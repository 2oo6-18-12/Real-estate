require('dotenv').config();
const {Pool}=require('pg');
const options={
 max:Number(process.env.DB_POOL_SIZE||5),
 connectionTimeoutMillis:10000,
 idleTimeoutMillis:30000
};
if(process.env.DATABASE_URL){
 options.connectionString=process.env.DATABASE_URL;
 if(process.env.DB_SSL==='true')options.ssl={rejectUnauthorized:true,...(process.env.DB_CA_CERT?{ca:process.env.DB_CA_CERT.replace(/\\n/g,'\n')}:{})};
}else{
 Object.assign(options,{user:process.env.DB_USER,host:process.env.DB_HOST,port:process.env.DB_PORT,database:process.env.DB_NAME,password:process.env.DB_PASSWORD});
}
module.exports=new Pool(options);
