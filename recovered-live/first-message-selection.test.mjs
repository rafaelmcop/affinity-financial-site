import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
test('email opens first message once, preserves manual selection and honors direct links',async()=>{
 const source=read('./public/agent-email.js');
 const fn=source.slice(source.indexOf('  async function load(showLoading'),source.indexOf('  let selectedAttachments'));
 const nodes=new Map();const opened=[];const context={CustomEvent:class {constructor(type,options){this.type=type;this.detail=options?.detail}},document:{dispatchEvent(){}},loadVersion:0,renderFolderPicker(){},URLSearchParams,location:{search:''},state:{folder:'inbox',items:[],selected:null},$:id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',innerHTML:''});return nodes.get(id)},api:async()=>({items:[{id:7},{id:8}]}),renderList(){},openMessage:async id=>{opened.push(id);context.state.selected={id}},playNewEmailSound(){},escape:String};
 vm.createContext(context);vm.runInContext(fn,context);await context.load();assert.deepEqual(opened,[7]);await context.load(false);assert.deepEqual(opened,[7]);context.state.selected=null;context.location.search='?messageId=8';await context.load();assert.deepEqual(opened,[7]);context.location.search='';context.api=async()=>({items:[]});await context.load();assert.deepEqual(opened,[7]);
});
test('WhatsApp opens first visible conversation only while connected and without a selection',async()=>{
 const source=read('./worker/affinity-agent-whatsapp-portal.js');
 const fn=source.slice(source.indexOf('async function refresh(){'),source.indexOf('\nasync function openChat'));
 const opened=[];const nodes=new Map();const context={matchMedia:()=>({matches:false}),refreshing:false,refreshContactNames(){},api:async action=>action==='status'?{state:'ready'}:[{chat:'12345678901@c.us'}],autoReconnectAttempted:false,serverChats:[],hydrateLidChats(){},escape:String,renderChats(){},chatRows:()=>context.serverChats,active:'',chatTitle:n=>n,$:id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',replaceChildren(){}});return nodes.get(id)},openChat:async n=>{opened.push(n);context.active=n}};
 vm.createContext(context);vm.runInContext(fn,context);await context.refresh();assert.deepEqual(opened,['12345678901@c.us']);await context.refresh();assert.equal(opened.length,1);context.active='';context.api=async action=>action==='status'?{state:'connecting'}:[];await context.refresh();assert.equal(opened.length,1);
});
