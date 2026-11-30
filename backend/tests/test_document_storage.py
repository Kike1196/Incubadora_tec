"""Local document storage and upload validation tests."""
import base64
from unittest import TestCase
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import document_storage as storage
from app.initial_registration import merge_files
from app.document_validation import validate_document


class DocumentStorageTest(TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)

    def test_documents_are_stored_and_read_from_database_content(self):
        with Session(self.engine) as db:
            item = storage.store_bytes(db, b"%PDF-test", "application/pdf", "projects/abc")
            self.assertEqual(item["bucket"], "postgres-local")
            self.assertIsNotNone(item["key"])
            self.assertEqual(item["content"], b"%PDF-test")
            self.assertEqual(storage.read_bytes(item["bucket"], item["key"], item["content"]), b"%PDF-test")

    def test_missing_local_content_returns_not_found(self):
        with self.assertRaises(HTTPException) as missing:
            storage.read_bytes("postgres-local", "missing")
        self.assertEqual(missing.exception.status_code, 404)

    def test_registration_annex_validation_and_total_limit(self):
        item = {"name": "rfc.pdf", "bucket": "postgres-local", "key": "annex", "size": 100, "tipo": "application/pdf"}
        existing = {"principal.rfc": item}
        self.assertEqual(merge_files({}, existing, {}), existing)
        with self.assertRaises(HTTPException):
            merge_files({}, {"principal.rfc": {**item, "size": 21 * 1024 * 1024}}, {})
        changed = merge_files({}, existing, {"principal.rfc": {"name": "new.pdf", "data": base64.b64encode(b"%PDF-new").decode()}})
        self.assertNotIn("key", changed["principal.rfc"])

    def test_rejects_disguised_archive_and_unsafe_filename(self):
        for name, content in (("fake.docx", b"PK fake"), ("../plan.pdf", b"%PDF-test"), ("plan.pdf\r\n", b"%PDF-test")):
            with self.assertRaises(HTTPException):
                validate_document(name, content)
