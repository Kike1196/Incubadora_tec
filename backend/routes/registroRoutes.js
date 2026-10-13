const express = require("express");
const router = express.Router({ caseSensitive: true });
const { registro } = require("../controladores/registrocontrolador");

router.post("/registro", registro);

module.exports = router;
