const { sendError } = require("../lib/errors");
const { handler } = require("../lib/errors");
const { accountData, saveAccount } = require("../lib/accounts");
exports.registro = handler(async (req, res) => {
  await saveAccount(await accountData(req.body, true, true));
  res.status(201).json({ success: true, message: "Registro exitoso. Usuario creado como emprendedor." });
});
