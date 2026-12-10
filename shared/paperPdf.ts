import {jsPDF} from 'jspdf';
import type {Sheet} from './model';
import {sheetSize} from './documentation';
/** Actual PDF page boxes; no browser print dialog or fit-to-page transformation. */
export function createLayoutPdf(pages:Sheet[]){
 if(!pages.length||pages.length>100)throw Error('La publicación requiere de 1 a 100 páginas.');
 const {w,h}=sheetSize(pages[0]),pdf=new jsPDF({orientation:w>h?'landscape':'portrait',unit:'mm',format:[w,h],compress:true,putOnlyUsedFonts:true});
 for(const sheet of pages.slice(1)){const {w,h}=sheetSize(sheet);pdf.addPage([w,h],w>h?'landscape':'portrait');}pdf.setPage(1);return pdf;
}
