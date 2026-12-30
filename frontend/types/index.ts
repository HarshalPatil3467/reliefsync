export type Risk='LOW'|'MEDIUM'|'HIGH';
export interface Region{ id:string; name:string; state:string; risk:Risk; score:number; rainfall:number; river:string; population:number; elevation:string; assistance:string }
export interface Shelter{ id:string; name:string; location:string; capacity:number; occupancy:number; food:number; water:number; medicine:number; priority:number; risk:Risk }
export interface Resource{ id:string; name:string; category:string; available:number; reserved:number; total:number; unit:string; status:'In Stock'|'Low Stock'|'Critical'|'Out of Stock' }
export interface Request{ id:string; title:string; location:string; severity:Risk; status:'Resolved'|'In Progress'|'SOS Active'|'Pending'; people:number }
