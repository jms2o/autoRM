import 'dotenv/config';
import mysql from 'mysql2/promise';
export const databaseConfigured=()=>Boolean(process.env.DATABASE_URL||(process.env.DB_NAME&&process.env.DB_USER&&process.env.DB_PASSWORD));
let pool:mysql.Pool|undefined;
export function db(){
 if(!databaseConfigured())throw new Error('DATABASE_NOT_CONFIGURED');
 if(!pool)pool=process.env.DATABASE_URL?mysql.createPool(process.env.DATABASE_URL):mysql.createPool({host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME,connectionLimit:5,charset:'utf8mb4',dateStrings:true});
 return pool;
}
