require("./loadEnv");

const mysql = require("mysql2");

const db = mysql.createPool({
  connectionLimit: 10,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
});

db.getConnection((err, connection) => {
  if (err) {
    console.error("Nie udało się połączyć z bazą:", err.message);
    process.exit(1);
  }
  console.log("Połączono z bazą danych");
  connection.release();
});

module.exports = db;