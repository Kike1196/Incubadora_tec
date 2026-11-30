"""Constancias del portal basadas en asistencia verificada por coordinación."""
from io import BytesIO
import base64
import re
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import landscape, portrait, A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph
from reportlab.lib.utils import ImageReader
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
from pypdf import PdfReader, PdfWriter


def build_event_certificate(registration, event, participant, template=None):
    config = template.configuracion if template else {}
    orientation = config.get('orientacion', 'horizontal') if isinstance(config, dict) else 'horizontal'
    page_width, page_height = landscape(A4) if orientation == 'horizontal' else portrait(A4)
    background_page = None
    if template and template.referencia_mime == 'application/pdf' and template.referencia_contenido:
        reference = PdfReader(BytesIO(template.referencia_contenido), strict=True)
        background_page = reference.pages[0]
        page_width = float(background_page.mediabox.width)
        page_height = float(background_page.mediabox.height)

    output = BytesIO()
    page = canvas.Canvas(output, pagesize=(page_width, page_height), pageCompression=1)
    page.setTitle("Constancia de participación")
    page.setAuthor("Portal de actividades")
    if template and template.referencia_mime in ('image/png', 'image/jpeg') and template.referencia_contenido:
        page.drawImage(ImageReader(BytesIO(template.referencia_contenido)), 0, 0,
                       width=page_width, height=page_height)

    logical_width, logical_height = (594, 420) if orientation == 'horizontal' else (420, 594)
    if not template or not template.referencia_contenido:
        page.setStrokeColor(colors.HexColor('#70223d'))
        page.setLineWidth(2)
        page.rect(18, 18, page_width - 36, page_height - 36)

    issued = datetime.now(ZoneInfo('America/Mexico_City')).strftime('%d/%m/%Y')
    replacements = {
        '{{nombre}}': participant.nombre,
        '{{evento}}': event.nombre,
        '{{fecha}}': event.fecha.strftime('%d/%m/%Y'),
        '{{hora}}': event.hora.strftime('%H:%M'),
        '{{modalidad}}': event.modalidad,
        '{{sede}}': event.sede or '—',
        '{{tipo}}': 'participación',
        '{{folio}}': str(registration.id),
        '{{emision}}': issued,
        '{{departamento}}': 'InnovaTec' if event.departamento == 'innovatec' else 'Incubadora',
    }

    def replace(value):
        for key, replacement in replacements.items():
            value = value.replace(key, str(replacement))
        return value

    elements = config.get('elements', []) if isinstance(config, dict) else []
    if not elements:
        elements = [
            {'type': 'text', 'text': 'CONSTANCIA DE PARTICIPACIÓN', 'x': 40, 'y': 35, 'width': 514, 'height': 42, 'fontSize': 23, 'color': '#70223d', 'align': 'center', 'bold': True},
            {'type': 'text', 'text': 'Se hace constar la participación de', 'x': 40, 'y': 105, 'width': 514, 'height': 30, 'fontSize': 14, 'color': '#2b2b2e', 'align': 'center'},
            {'type': 'text', 'text': '{{nombre}}', 'x': 40, 'y': 145, 'width': 514, 'height': 42, 'fontSize': 24, 'color': '#2b2b2e', 'align': 'center', 'bold': True},
            {'type': 'text', 'text': 'por su participación en {{evento}}', 'x': 40, 'y': 210, 'width': 514, 'height': 45, 'fontSize': 16, 'color': '#2b2b2e', 'align': 'center'},
            {'type': 'text', 'text': '{{fecha}} · {{modalidad}} · {{sede}}', 'x': 40, 'y': 275, 'width': 514, 'height': 30, 'fontSize': 12, 'color': '#625d60', 'align': 'center'},
            {'type': 'text', 'text': 'Folio: {{folio}}', 'x': 40, 'y': 355, 'width': 514, 'height': 20, 'fontSize': 9, 'color': '#625d60', 'align': 'center'},
        ]

    scale_x, scale_y = page_width / logical_width, page_height / logical_height
    for index, element in enumerate(elements):
        x = float(element.get('x', 0)) * scale_x
        width = float(element.get('width', 100)) * scale_x
        height = float(element.get('height', 30)) * scale_y
        y = page_height - (float(element.get('y', 0)) + float(element.get('height', 30))) * scale_y
        if element.get('type') == 'image':
            match = re.fullmatch(r'data:image/(?:png|jpeg);base64,([A-Za-z0-9+/=]+)', element.get('src', ''))
            if not match:
                raise ValueError('La imagen de la plantilla no es válida.')
            image_data = base64.b64decode(match.group(1), validate=True)
            page.drawImage(ImageReader(BytesIO(image_data)), x, y, width=width, height=height,
                           preserveAspectRatio=True, anchor='c', mask='auto')
            continue
        text = replace(str(element.get('text', '')))
        font_size = float(element.get('fontSize', 12)) * min(scale_x, scale_y)
        alignment = {'left': TA_LEFT, 'center': TA_CENTER, 'right': TA_RIGHT}.get(element.get('align'), TA_CENTER)
        style = ParagraphStyle(
            f'certificate-{index}', fontName='Helvetica-Bold' if element.get('bold') else 'Helvetica',
            fontSize=font_size, leading=font_size * 1.25, alignment=alignment,
            textColor=colors.HexColor(str(element.get('color', '#2b2b2e'))),
        )
        paragraph = Paragraph(escape(text).replace('\n', '<br/>'), style)
        _, paragraph_height = paragraph.wrap(width, height)
        paragraph.drawOn(page, x, y + max(0, (height - paragraph_height) / 2))
    page.showPage()
    page.save()
    overlay_bytes = output.getvalue()
    if background_page is None:
        return overlay_bytes
    overlay = PdfReader(BytesIO(overlay_bytes), strict=True).pages[0]
    background_page.merge_page(overlay)
    writer = PdfWriter()
    writer.add_page(background_page)
    result = BytesIO()
    writer.write(result)
    return result.getvalue()


def build_innovatec_diploma(team, convocatoria, proposal, member, template=None):
    """Render a coordination-approved template or the institutional default."""
    from reportlab.pdfgen import canvas
    from reportlab.lib.utils import ImageReader

    output = BytesIO()
    page = canvas.Canvas(output, pagesize=A4, pageCompression=1)
    width, height = A4
    role = 'asesor docente' if member.tipo == 'asesor' else 'participante'
    issued = datetime.now(ZoneInfo('America/Mexico_City')).strftime('%d/%m/%Y')
    values = {
        'nombre': member.nombre,
        'proyecto': proposal.datos['nombre'],
        'equipo': proposal.datos['equipo'],
        'tipo': role,
        'anio': str(convocatoria.anio),
        'folio': team.folio,
        'fecha': issued,
    }

    def replace(value):
        for key, replacement in values.items():
            value = value.replace('{{' + key + '}}', str(replacement))
        return value

    page.setFillColor(colors.HexColor('#700020'))
    page.setStrokeColor(colors.HexColor('#700020'))
    page.setLineWidth(2)
    page.rect(20, 20, width - 40, height - 40)
    page.setStrokeColor(colors.HexColor('#b9aeb3'))
    page.setLineWidth(0.6)
    page.rect(28, 28, width - 56, height - 56)

    config = template.get('configuracion') if template else None
    elements = config.get('elements', []) if isinstance(config, dict) else []
    if not elements:
        elements = [
            {'type': 'text', 'text': 'DIPLOMA', 'x': 110, 'y': 510, 'width': 200, 'height': 40, 'fontSize': 28, 'color': '#700020', 'align': 'center'},
            {'type': 'text', 'text': 'Se otorga el presente reconocimiento a', 'x': 90, 'y': 430, 'width': 240, 'height': 30, 'fontSize': 13, 'color': '#2b2b2e', 'align': 'center'},
            {'type': 'text', 'text': '{{nombre}}', 'x': 70, 'y': 380, 'width': 280, 'height': 40, 'fontSize': 21, 'color': '#2b2b2e', 'align': 'center'},
            {'type': 'text', 'text': 'por su participación como {{tipo}} en el proyecto {{proyecto}}', 'x': 70, 'y': 330, 'width': 280, 'height': 70, 'fontSize': 14, 'color': '#2b2b2e', 'align': 'center'},
            {'type': 'text', 'text': 'InnovaTec {{anio}} · Equipo: {{equipo}}', 'x': 70, 'y': 250, 'width': 280, 'height': 30, 'fontSize': 12, 'color': '#625d60', 'align': 'center'},
            {'type': 'text', 'text': 'Folio: {{folio}} · Emisión: {{fecha}}', 'x': 70, 'y': 70, 'width': 280, 'height': 30, 'fontSize': 9, 'color': '#625d60', 'align': 'center'},
        ]

    sx = width / 420
    sy = height / 594
    for element in elements:
        x = float(element.get('x', 0)) * sx
        y = height - (float(element.get('y', 0)) + float(element.get('height', 20))) * sy
        element_width = float(element.get('width', 100)) * sx
        element_height = float(element.get('height', 30)) * sy
        if element.get('type') == 'image':
            source = element.get('src', '')
            match = re.match(r'^data:image/[a-zA-Z.+-]+;base64,(.+)$', source)
            if match:
                try:
                    image = ImageReader(BytesIO(base64.b64decode(match.group(1))))
                    page.drawImage(image, x, y, width=element_width, height=element_height, preserveAspectRatio=True, mask='auto')
                except Exception:
                    pass
            continue
        text = replace(str(element.get('text', '')))
        font_size = max(6, float(element.get('fontSize', 12)) * min(sx, sy))
        page.setFillColor(colors.HexColor(str(element.get('color', '#2b2b2e'))))
        page.setFont('Helvetica-Bold' if element.get('bold', False) else 'Helvetica', font_size)
        align = element.get('align', 'left')
        lines = text.splitlines() or ['']
        line_height = font_size * 1.25
        for index, line in enumerate(lines):
            line_width = page.stringWidth(line, page._fontname, font_size)
            line_x = x
            if align == 'center':
                line_x = x + (element_width - line_width) / 2
            elif align == 'right':
                line_x = x + element_width - line_width
            page.drawString(line_x, y + element_height - font_size - index * line_height, line)

    page.showPage()
    page.save()
    return output.getvalue()
