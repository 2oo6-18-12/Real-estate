import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { pool } from '../src/services/postgres.js';
if (!pool) throw Error('DATABASE_URL is required');
const listings=JSON.parse(await readFile(new URL('../sql/listings.json',import.meta.url)));
const client=await pool.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(727345)');
  await client.query('CREATE TABLE IF NOT EXISTS he_seeds(name text PRIMARY KEY)');
  const inserted=await client.query("INSERT INTO he_seeds VALUES('algeria-v1') ON CONFLICT DO NOTHING");
  if(inserted.rowCount){
    for(const p of listings){
      const result=await client.query('INSERT INTO properties(title,description,listing_type,rent_period,property_category,price,bedrooms,bathrooms,area_sqm,location,images,features,latitude,longitude,coordinates_verified) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,true) RETURNING id,api_id',
      [p.title,p.description,p.listing_type,p.rent_period,p.property_category,p.price,p.bedrooms,p.bathrooms,p.area_sqm,p.location,p.images,p.features||[],...p.coordinates]);
      const property=result.rows[0];
      await client.query("INSERT INTO inquiries(property_id,client_name,client_email,client_phone,inquiry_type,message) VALUES($1,'Demo Visitor','visitor@example.invalid','0000000000','visit','Is an afternoon viewing available?')",[property.id]);
      for(let i=1;i<=7;i++){
        const session=crypto.randomUUID();
        await client.query("INSERT INTO he_visit_events VALUES(current_date-$1::int,$2,'visit',''),(current_date-$1::int,$2,'property_view',$3)",[i,session,property.api_id]);
      }
      for(const [kind,amount] of [['commission',42000],['expense',4500]]){
        const id=crypto.randomUUID(), day=new Date(Date.now()-7*86400000).toISOString();
        const entry={id,kind,amount,date:day.slice(0,10),createdAt:day,createdBy:'agency@example.invalid',propertyId:property.api_id,propertyTitle:p.title,note:'Fictional agency demo'};
        if(kind==='commission') entry.eventId=id;
        await client.query('INSERT INTO he_finance VALUES($1,$2,$3)',[id,entry,amount]);
      }
    }
  }
  await client.query('COMMIT');
} catch(e){await client.query('ROLLBACK');throw e;}
finally{client.release();await pool.end();}
