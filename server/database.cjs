const mysql = require('mysql2/promise');
const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

function config(withDatabase = true) {
  const value = {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
  };
  if (withDatabase) value.database = process.env.MYSQL_DATABASE || 'hotel_management';
  return value;
}

async function createDatabase() {
  const database = process.env.MYSQL_DATABASE || 'hotel_management';
  if (!/^[A-Za-z0-9_]{1,64}$/.test(database)) throw new Error('MYSQL_DATABASE must contain only letters, numbers and underscores.');
  const connection = await mysql.createConnection(config(false));
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await connection.end();
  const pool = mysql.createPool({ ...config(true), waitForConnections: true, connectionLimit: 5, jsonStrings: true });
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8')
    .replace(/USE\s+hotel_management\s*;/i, `USE \`${database}\`;`);
  for (const statement of schema.split(';').map(value => value.trim()).filter(Boolean)) await pool.query(statement);
  return {
    get: async (sql, params = []) => (await pool.execute(sql, params))[0][0],
    all: async (sql, params = []) => (await pool.execute(sql, params))[0],
    run: async (sql, params = []) => (await pool.execute(sql, params))[0],
    close: () => pool.end(),
  };
}

module.exports = { createDatabase };
