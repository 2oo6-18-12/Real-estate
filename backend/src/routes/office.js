import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { pool } from '../services/postgres.js';
import { validate } from '../middleware/validate.js';
const router=Router();
router.use(['/inquiries', '/accounts'], (req, res, next) => pool ? next() : res.status(503).json({error:'PostgreSQL is required'}));
router.get('/inquiries',async(req,res)=>{
  res.json((await pool.query('SELECT i.*,p.title FROM inquiries i LEFT JOIN properties p ON p.id=i.property_id ORDER BY i.id DESC')).rows);
});
router.patch('/inquiries/:id',validate(z.strictObject({status:z.enum(['new','contacted','closed'])})),async(req,res)=>{
  if(!/^\d{1,9}$/.test(req.params.id)) return res.sendStatus(400);
  const result=await pool.query('UPDATE inquiries SET status=$1 WHERE id=$2 RETURNING id,status',[req.input.status,req.params.id]);
  if(!result.rowCount) return res.sendStatus(404);
  res.json(result.rows[0]);
});
router.get('/accounts',async(req,res)=>res.json((await pool.query('SELECT id,email,full_name FROM admins ORDER BY id')).rows));
router.post('/accounts',validate(z.strictObject({email:z.email().max(150),name:z.string().trim().min(1).max(100),password:z.string().min(15).refine(s=>Buffer.byteLength(s)<=72)})),async(req,res)=>{
  const {email,name,password}=req.input;
  await pool.query('INSERT INTO admins(full_name,email,password_hash) VALUES($1,$2,$3)',[name,email.toLowerCase(),await bcrypt.hash(password,12)]);
  res.sendStatus(201);
});
export default router;
