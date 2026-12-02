import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Workbook, SpreadsheetFile } from '@oai/artifact-tool';
const samples = [
  { name: 'production-sample', sheet: 'Production', rows: [
    ['Unit','Month','Year','Quarter','Party Name','Bearing No.','Category','QTY.','Basic Value','With GST Value'],
    ['P-2','October',2026,'Q3','Sample Customer A','6205','BALL BEARING',1000,150000,177000],
    ['IPC','October',2026,'Q3','Sample Customer B','6206','BALL BEARING',600,90000,106200],
    ['P-2','November',2026,'Q3','Sample Customer A','06WC','TAPER ROLLER BEARING',400,40000,47200]
  ], widths:[14,16,12,12,25,18,30,14,18,20], nums:['C2:C4','H2:J4'] },
  { name: 'pending-sample', sheet: 'Pending', rows: [
    ['Bearing No.','Pending Qty','Unit'],['6205',200,'P-2'],['6206',100,'IPC'],['06WC',50,'']
  ], widths:[20,20,18], nums:['B2:B4'] },
  { name: 'stock-sample', sheet: 'Stock', rows: [
    ['Bearing No.','Stock Qty'],['6205',300],['6206',150],['06WC',80]
  ], widths:[20,20], nums:['B2:B4'] }
];
for (const spec of samples) {
  const wb = Workbook.create();
  const sh = wb.worksheets.add(spec.sheet);
  sh.showGridLines = false;
  const last = String.fromCharCode(64+spec.rows[0].length);
  sh.getRange(`A1:${last}4`).values = spec.rows;
  sh.getRange(`A1:${last}4`).format.font = {name:'Arial',size:11,color:'#1F2937'};
  sh.getRange(`A1:${last}4`).format.rowHeight = 25;
  sh.getRange(`A1:${last}1`).format = {fill:'#24476B',font:{name:'Arial',size:11,bold:true,color:'#FFFFFF'},horizontalAlignment:'center'};
  for(let i=0;i<spec.widths.length;i++) sh.getRange(`${String.fromCharCode(65+i)}1:${String.fromCharCode(65+i)}4`).format.columnWidth = spec.widths[i];
  for(const r of spec.nums) sh.getRange(r).setNumberFormat('#,##0');
  if(spec.sheet==='Production') sh.getRange('C2:C4').setNumberFormat('0');
  sh.getRange(spec.sheet==='Production'?'F2:F4':'A2:A4').setNumberFormat('@');
  sh.getRange(`A3:${last}3`).format.fill = '#F0F4F8';
  sh.freezePanes.freezeRows(1);
  wb.recalculate();
  console.log((await wb.inspect({kind:'table',range:`${spec.sheet}!A1:${last}4`,include:'values,formulas',tableMaxRows:4,tableMaxCols:10,maxChars:2500})).ndjson);
  const preview = await wb.render({sheetName:spec.sheet,range:`A1:${last}4`,scale:1.5,format:'png'});
  await fs.writeFile(new URL(`${spec.name}.png`,import.meta.url),new Uint8Array(await preview.arrayBuffer()));
  const output = await SpreadsheetFile.exportXlsx(wb);
  await output.save(fileURLToPath(new URL(`${spec.name}.xlsx`,import.meta.url)));
}
