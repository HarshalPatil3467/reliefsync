import {Region,Shelter,Resource,Request} from '../types';
export const regions:Region[]=[
{id:'r1',name:'Kamrup Metro',state:'Assam',risk:'HIGH',score:92,rainfall:224,river:'Critical',population:185000,elevation:'Low',assistance:'Very High'},
{id:'r2',name:'Dibrugarh',state:'Assam',risk:'HIGH',score:84,rainfall:188,river:'High',population:132000,elevation:'Low',assistance:'High'},
{id:'r3',name:'Puri',state:'Odisha',risk:'MEDIUM',score:63,rainfall:142,river:'Moderate',population:85000,elevation:'Medium',assistance:'Medium'},
{id:'r4',name:'Wayanad',state:'Kerala',risk:'LOW',score:34,rainfall:96,river:'Normal',population:42000,elevation:'High',assistance:'Low'}];
export const shelters:Shelter[]=[
{id:'s1',name:'Central Relief Shelter',location:'Guwahati, Assam',capacity:200,occupancy:142,food:120,water:320,medicine:45,priority:94,risk:'HIGH'},
{id:'s2',name:'Medical Camp Shelter',location:'Dibrugarh, Assam',capacity:150,occupancy:112,food:95,water:180,medicine:28,priority:88,risk:'HIGH'},
{id:'s3',name:'Flood Relief Shelter',location:'Tezpur, Assam',capacity:100,occupancy:60,food:140,water:260,medicine:50,priority:71,risk:'MEDIUM'},
{id:'s4',name:'Community Shelter',location:'Puri, Odisha',capacity:180,occupancy:92,food:220,water:420,medicine:75,priority:55,risk:'MEDIUM'}];
export const resources:Resource[]=[
{id:'1',name:'Food Packets',category:'Food',available:320,reserved:80,total:400,unit:'Packets',status:'In Stock'},
{id:'2',name:'Water Bottles',category:'Water',available:210,reserved:40,total:250,unit:'Bottles',status:'In Stock'},
{id:'3',name:'Blankets',category:'Shelter',available:55,reserved:20,total:75,unit:'Pcs',status:'Low Stock'},
{id:'4',name:'Paracetamol 500mg',category:'Medicine',available:120,reserved:30,total:150,unit:'Strips',status:'In Stock'},
{id:'5',name:'T-Shirts',category:'Clothing',available:0,reserved:0,total:0,unit:'Pcs',status:'Out of Stock'}];
export const requests:Request[]=[
{id:'REQ-2026-0008',title:'Severe Flooding',location:'Guwahati, Assam',severity:'HIGH',status:'SOS Active',people:180},
{id:'REQ-2026-0007',title:'Drinking Water Required',location:'Tezpur, Assam',severity:'MEDIUM',status:'In Progress',people:75},
{id:'REQ-2026-0006',title:'Medical Assistance',location:'Nagaon, Assam',severity:'HIGH',status:'Resolved',people:32},
{id:'REQ-2026-0005',title:'Food Packets Needed',location:'Dibrugarh, Assam',severity:'MEDIUM',status:'Resolved',people:54}];
