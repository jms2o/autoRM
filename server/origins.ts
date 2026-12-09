// Explicit deployment allowlist. Never infer trusted origins from Host/Forwarded headers.
export const temporaryHostingOrigin='https://stately-beige-shark-17.hostingersite.com';
export function allowedOrigins(production:boolean,configured?:string){
 const origins=[temporaryHostingOrigin];
 if(configured){try{const url=new URL(configured.trim());if(['http:','https:'].includes(url.protocol))origins.push(url.origin);}catch{}}
 if(!production)origins.push('http://localhost:5173','http://127.0.0.1:5173','http://localhost:3000','http://127.0.0.1:3000');
 return new Set(origins);
}
