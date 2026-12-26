require("dotenv").config()
const pool = require('../src/config/db')
const bcrypt = require('bcrypt')

async function seedAdmin(){
    const {ADMIN_EMAIL ,ADMIN_PASSWORD} = process.env
    if(!ADMIN_EMAIL || !ADMIN_PASSWORD){
        console.error('ADMIN_EMAIL and ADMIND_PASSWORD must be set in .env')
        process.exit(1)
    }
    try{
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 10);
    const result = await pool.query(
      `INSERT INTO admins (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, full_name, email`,
      ['Horizon Admin', ADMIN_EMAIL, hashedPassword]
    );
    if (result.rowCount > 0) {
      console.log('Admin account seeded:', result.rows[0]);
    } else {
      console.log('Admin account already exists');
    }
    } catch (error) {
    console.error('Error seeding admin:', error.message);
     } finally {
    await pool.end();
    }
}

seedAdmin();

