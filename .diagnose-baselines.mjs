import fs from 'node:fs';
import mongoose from 'mongoose';
for(const line of fs.readFileSync('.env.local','utf8').split('\n')) {const i=line.indexOf('=');if(i>0)process.env[line.slice(0,i).trim()]=line.slice(i+1).trim().replace(/^['"]|['"]$/g,'');}
try {
 const {default:connect}=await import('./lib/db.js'); await connect(); const db=mongoose.connection.db;
 const counts={};for(const name of ['records','pendings','stocks','productionplans','planitems'])counts[name]=await db.collection(name).countDocuments();console.log('counts',JSON.stringify(counts));
 console.log('history periods',JSON.stringify(await db.collection('records').aggregate([{$group:{_id:{month:'$month',year:'$year'},rows:{$sum:1},quantity:{$sum:'$quantity'}}},{$sort:{'_id.year':1}}]).toArray()));
 const plans=await db.collection('productionplans').find({}).sort({createdAt:-1}).limit(3).toArray(); for(const p of plans){console.log('plan',JSON.stringify(p));console.log('items summary',JSON.stringify(await db.collection('planitems').aggregate([{$match:{planId:p._id}},{$group:{_id:'$targetMonth',count:{$sum:1},cy:{$sum:'$qtyRecent'},py:{$sum:'$qtyPrevious'},target:{$sum:'$targetQty'}}}]).toArray()));}
} catch(e){console.log('Diagnostic failed',e.name);}finally{await mongoose.disconnect();}
