const { pool } = require("../config/database");
async function transaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const execute = async (sql, params = []) => (await connection.execute(sql, params))[0];
    const result = await work(execute);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
}
module.exports = { transaction };
