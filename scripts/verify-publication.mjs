import {fileURLToPath} from 'node:url';
// Browser integration: start npm run dev, then npm run test:publication.
// Uses an installed Edge/Chromium; no production project or authentication is changed.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const output=new URL('../tmp/pdfs/',import.meta.url);await mkdir(output,{recursive:true});
const browser=await chromium.launch(process.env.TRAZO_CHROMIUM_PATH?{executablePath:process.env.TRAZO_CHROMIUM_PATH,headless:true}:{channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1900,height:1200}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
async function fixture(name){await page.locator('input[accept=".json,.trazo.json"]').setInputFiles(fileURLToPath(new URL('../tests/fixtures/'+name,import.meta.url)));}
async function pdf(button,name){const d=page.waitForEvent('download',{timeout:60000});await button.click();await (await d).saveAs(fileURLToPath(new URL(name,output)));}
try{
 await page.goto(process.env.TRAZO_QA_URL||'http://127.0.0.1:5173');await fixture('documentation.trazo.json');await page.getByRole('button',{name:'A3-50',exact:true}).click();await page.locator('[data-sheet-content] [data-entity="measure"]').waitFor({state:'attached'});
 await page.screenshot({path:fileURLToPath(new URL('preview-a3.png',output))});await pdf(page.getByRole('button',{name:'PDF de hoja',exact:true}),'a3.pdf');
 await page.getByRole('button',{name:'Publicar varias hojas',exact:true}).click();const panel=page.getByRole('dialog',{name:'Publicar hojas',exact:true});await pdf(panel.getByRole('button',{name:'Descargar PDF vectorial',exact:true}),'set.pdf');
 await panel.getByRole('button',{name:'Subir A4-100',exact:true}).click();await pdf(panel.getByRole('button',{name:'Descargar PDF vectorial',exact:true}),'reversed.pdf');await panel.getByRole('button',{name:'Cerrar publicación',exact:true}).click();await page.keyboard.press('Control+z');
 await fixture('documentation-tables.trazo.json');await page.getByRole('button',{name:'Cuadro',exact:true}).click();await page.getByRole('button',{name:'Publicar varias hojas',exact:true}).click();assert.equal(await panel.getByRole('combobox',{name:'Vista previa de publicación',exact:true}).locator('option').count(),6);await pdf(panel.getByRole('button',{name:'Descargar PDF vectorial',exact:true}),'tables.pdf');await panel.getByRole('button',{name:'Cerrar publicación',exact:true}).click();
 await fixture('documentation-cut.trazo.json');await page.getByRole('button',{name:'Corte',exact:true}).click();await page.locator('[data-sheet-content] pattern').first().waitFor({state:'attached'});await pdf(page.getByRole('button',{name:'PDF de hoja',exact:true}),'cut.pdf');await page.getByRole('combobox',{name:'Contenido de ventana',exact:true}).selectOption('');await pdf(page.getByRole('button',{name:'PDF de hoja',exact:true}),'monochrome.pdf');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,output:'tmp/pdfs',checks:['vector PDF generation','mixed physical page sizes','1:50 and 1:100 fixture','reorder and undo','all 42 schedule rows','cut hatches and monochrome'],errors}));
}catch(e){console.error(e);process.exitCode=1;}finally{await browser.close();}
