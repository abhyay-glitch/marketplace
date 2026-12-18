const C=window.COUNTRIES,CAT=window.CATALOG,CATS=Object.keys(CAT),COND=window.CONDITIONS;
const LABEL={brand:"Brand",color:"Color",size:"Size(s)",condition:"Condition"},ORDER=["brand","color","size","condition"];
const HINT={brand:"e.g. Nike",color:"e.g. Black",size:"e.g. S, M, L (commas = buyer chooses)"};
const D=(id,title,p,category,subcategory,description,attrs={},city="Iloilo City")=>({id,title,price_cents:p,category,subcategory,description,attrs,images:[],country:"PH",city,currency:"PHP"});
const DEMO=[D(1,"Handwoven buri basket",45000,"Crafts & Handmade","Woven & Baskets","Sturdy market basket, woven in Iloilo.",{color:"Natural",size:"Medium"}),
 D(2,"Dried mango, 500g",32000,"Food & Drinks","Snacks","No added sugar. Packed weekly.",{size:"500g"},"Cebu City"),
 D(3,"Hablon throw pillow",68000,"Home & Living","Home Decor","Traditional Panay weave, 18-inch cover.",{color:"Blue",size:"18 inch"}),
 D(4,"Beaded tote bag",89000,"Fashion","Bags","Lined, with inner zip pocket.",{color:"Black",size:"Small, Large",condition:"New"},"Manila"),
 D(5,"Logo design (1 concept)",250000,"Services","Design & Creative","Delivered in 3 days as PNG and SVG."),
 D(6,"Calamansi marmalade",21000,"Food & Drinks","Pantry","Small batch, 250ml jar.",{size:"250ml"})];
const $=s=>document.querySelector(s);
const FM={},fm=cur=>FM[cur]||(FM[cur]=new Intl.NumberFormat(undefined,{style:"currency",currency:cur}));
const money=(c,cur="PHP")=>{const f=fm(cur);return f.format(c/10**f.resolvedOptions().maximumFractionDigits)};
const DN=(()=>{try{return new Intl.DisplayNames(undefined,{type:"region"})}catch{return null}})();
const cname=c=>{try{return DN.of(c)}catch{return c}};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const place=p=>[p.city,cname(p.country)].filter(Boolean).join(", ");
const imgs=p=>p.images?.length?p.images:(p.image_key?[p.image_key]:[]);
const sizeOpts=p=>String(p.attrs?.size||"").split(",").map(s=>s.trim()).filter(Boolean);
const live=!!window.PLAZA?.supabaseUrl;
let products=[],cat="All",sub="All",ctry="All",pics=[],cart=JSON.parse(localStorage.getItem("cart")||"[]").map(i=>({...i,key:i.key||i.id+"|"})),sb=null,session=null;
const names=Object.keys(C).sort((a,b)=>cname(a).localeCompare(cname(b)));
$("#countryFilter").innerHTML='<option value="All">All countries</option>'+names.map(c=>`<option value="${c}">${esc(cname(c))}</option>`).join("");
$("#sCountry").innerHTML=names.map(c=>`<option value="${c}">${esc(cname(c))}</option>`).join("");$("#sCountry").value="PH";
const toast=m=>{const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3200)};
const token=async()=>session?.access_token;
async function api(path,opts={}){const t=await token();
 const r=await fetch("/api/"+path,{...opts,headers:{...(opts.headers||{}),...(t?{Authorization:"Bearer "+t}:{})}});
 if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||"Request failed ("+r.status+")");return r.json()}
async function load(){try{products=await api("products")}catch(e){products=live?[]:DEMO;if(live)toast(e.message)}render()}
function render(){
 $("#cats").innerHTML=["All",...CATS].map(c=>`<button aria-pressed="${c===cat}" data-c="${esc(c)}">${esc(c)}</button>`).join("");
 $("#subs").innerHTML=cat==="All"?"":["All",...CAT[cat].sub].map(s=>`<button aria-pressed="${s===sub}" data-s="${esc(s)}">${esc(s)}</button>`).join("");
 const q=$("#q").value.toLowerCase();
 const list=products.filter(p=>(cat==="All"||p.category===cat)&&(sub==="All"||p.subcategory===sub)&&(ctry==="All"||p.country===ctry)&&(p.title+p.description+(p.attrs?.brand||"")).toLowerCase().includes(q));
 $("#empty").hidden=list.length>0;
 $("#grid").innerHTML=list.map(p=>{const im=imgs(p);return `<article class="card" data-open="${p.id}"><div class="thumb" ${im[0]?`style="background-image:url('${photoUrl(im[0])}')"`:""}>${im[0]?"":esc(p.subcategory||p.category)}</div>
  <div class="body"><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><span class="where">${esc(place(p))}</span><span class="price">${money(p.price_cents,p.currency)}</span>
  <button data-add="${p.id}">${sizeOpts(p).length>1?"Choose size":"Add to cart"}</button></div></article>`}).join("");
 $("#cartCount").textContent=cart.reduce((n,i)=>n+i.qty,0);
}
function openDetail(id){const p=products.find(x=>x.id==id);if(!p)return;const im=imgs(p),opts=sizeOpts(p);
 $("#detailBody").innerHTML=`<div class="gal"><div class="main" id="gMain" ${im[0]?`style="background-image:url('${photoUrl(im[0])}')"`:""}>${im[0]?"":esc(p.subcategory||p.category)}</div>
  ${im.length>1?`<div class="thumbs">${im.map((k,i)=>`<button type="button" data-g="${esc(k)}" aria-label="Photo ${i+1}" style="background-image:url('${photoUrl(k)}')"></button>`).join("")}</div>`:""}</div>
  <h2>${esc(p.title)}</h2><p class="where">${esc(p.category)}${p.subcategory?" › "+esc(p.subcategory):""} · ${esc(place(p))}</p><div class="price">${money(p.price_cents,p.currency)}</div>
  <dl class="attrs">${ORDER.filter(k=>p.attrs?.[k]&&!(k==="size"&&opts.length>1)).map(k=>`<dt>${LABEL[k]}</dt><dd>${esc(p.attrs[k])}</dd>`).join("")}</dl>
  ${opts.length>1?`<label>Size<select id="dOpt"><option value="">Choose a size</option>${opts.map(o=>`<option>${esc(o)}</option>`).join("")}</select></label>`:""}
  <p>${esc(p.description)}</p>
  <div class="row"><button class="ghost dark" data-close type="button">Close</button><button class="ghost dark" data-msgp="${p.id}" type="button">Message seller</button><button class="cta" data-addd="${p.id}" type="button">Add to cart</button></div>`;
 $("#detailDlg").showModal()}
function addToCart(p,opt=""){const cur=p.currency||"PHP",o=opt||(sizeOpts(p).length===1?sizeOpts(p)[0]:"");
 if(cart.length&&cart[0].currency!==cur)return toast("Your cart holds one currency at a time. Check out first, then add this item.");
 const key=p.id+"|"+o,i=cart.find(x=>x.key===key);i?i.qty++:cart.push({key,id:p.id,title:p.title,option:o,price_cents:p.price_cents,currency:cur,qty:1});renderCart();toast("Added to cart")}
function renderCart(){const cur=cart[0]?.currency||"PHP";
 $("#cartItems").innerHTML=cart.length?cart.map(i=>`<div class="line"><span>${esc(i.title)}${i.option?` (${esc(i.option)})`:""} × ${i.qty}</span><span>${money(i.price_cents*i.qty,i.currency)} <button data-rm="${esc(i.key)}">Remove</button></span></div>`).join(""):"<p>Your cart is empty. Add a listing to get started.</p>";
 $("#cartTotal").textContent=money(cart.reduce((s,i)=>s+i.price_cents*i.qty,0),cur);
 localStorage.setItem("cart",JSON.stringify(cart));render()}
function fillCats(){$("#sCat").innerHTML=CATS.map(c=>`<option>${esc(c)}</option>`).join("");fillSubs()}
function fillSubs(){const c=CAT[$("#sCat").value];$("#sSub").innerHTML=c.sub.map(s=>`<option>${esc(s)}</option>`).join("");
 $("#sAttrs").innerHTML=c.fields.map(f=>f==="condition"?`<label>Condition<select data-attr="condition">${COND.map(x=>`<option>${x}</option>`).join("")}</select></label>`:`<label>${LABEL[f]}<input data-attr="${f}" maxlength="${f==="size"?60:40}" placeholder="${HINT[f]}"></label>`).join("")}
function drawPics(){$("#sThumbs").innerHTML=pics.map((p,i)=>`<div class="pic" style="background-image:url('${p.url}')"><button type="button" data-rmpic="${i}" aria-label="Remove photo">×</button></div>`).join("");$("#picCount").textContent=pics.length+"/10"}
fillCats();$("#sCat").onchange=fillSubs;$("#sCountry").onchange=()=>$("#sCur").textContent=C[$("#sCountry").value];
$("#sImgs").onchange=e=>{for(const f of e.target.files){if(pics.length>=10){toast("Maximum of 10 photos");break}if(f.type.startsWith("image/"))pics.push({file:f,url:URL.createObjectURL(f)})}e.target.value="";drawPics()};
if(!window.PLAZA?.photos){$("#sImgs").closest("label").style.display="none"}
function photoUrl(k){return `${(window.PLAZA?.supabaseUrl||"").replace(/\/$/,"")}/storage/v1/object/public/photos/${k.split("/").map(encodeURIComponent).join("/")}`}
const MSG={"Invalid login credentials":"Wrong email or password. If you haven't created an account yet, choose Create account.",
 "Email not confirmed":"Your email isn't confirmed yet. Open the confirmation email we sent, or tap Resend confirmation email.",
 "User already registered":"This email already has an account. Please sign in, or use Forgot password."};
const say=(t,kind="err")=>{const m=$("#authMsg");m.textContent=t;m.className="msg "+(t?kind:"")};
const nice=e=>MSG[e.message]||(/rate limit/i.test(e.message)?"Too many emails were sent. Please wait a few minutes and try again.":e.message);
const busy=(b,on,label)=>{b.disabled=on;b.textContent=on?"Please wait…":label};
const pwOk=p=>p.length>=8&&/[A-Za-z]/.test(p)&&/\d/.test(p);
function pwHint(){const p=$("#uPass").value;[["len",p.length>=8],["let",/[A-Za-z]/.test(p)],["num",/\d/.test(p)]].forEach(([k,ok])=>$("#r-"+k).className=ok?"ok":"")}
function tab(w){const up=w==="up";$("#inForm").hidden=up;$("#upForm").hidden=!up;$("#tabIn").setAttribute("aria-selected",!up);$("#tabUp").setAttribute("aria-selected",up);$("#authTitle").textContent=up?"Create your account":"Welcome back";say("")}
function openAuth(w="in"){tab(w);$("#authDlg").showModal()}
async function signIn(e){e.preventDefault();const email=$("#iEmail").value.trim(),password=$("#iPass").value,b=$("#iGo");
 if(!email||!password)return say("Enter your email and password.");
 busy(b,true);const r=await sb.auth.signInWithPassword({email,password});busy(b,false,"Sign in");
 if(r.error)return say(nice(r.error));
 $("#authDlg").close();toast("Signed in")}
async function signUp(e){e.preventDefault();const name=$("#uName").value.trim(),email=$("#uEmail").value.trim(),p=$("#uPass").value,b=$("#uGo");
 if(name.length<2)return say("Enter your full name.");
 if(!/^\S+@\S+\.\S+$/.test(email))return say("Enter a valid email address.");
 if(!pwOk(p))return say("Your password needs at least 8 characters, with a letter and a number.");
 if(p!==$("#uPass2").value)return say("The two passwords don't match.");
 if(!$("#uAgree").checked)return say("Please agree to the Privacy and listing rules to continue.");
 busy(b,true);const r=await sb.auth.signUp({email,password:p,options:{data:{full_name:name},emailRedirectTo:location.origin}});busy(b,false,"Create account");
 const exists=r.error?.message==="User already registered"||(r.data?.user&&r.data.user.identities?.length===0);
 if(exists){tab("in");$("#iEmail").value=email;return say(MSG["User already registered"])}
 if(r.error)return say(nice(r.error));
 if(!r.data.session)return say("Account created. We sent a confirmation link to "+email+". Open it (check Spam too), then sign in.","ok");
 $("#authDlg").close();toast("Welcome, "+name.split(" ")[0]+"!")}
async function forgot(){const email=$("#iEmail").value.trim();
 if(!email)return say("Type your email in the box above first.");
 const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
 say(r.error?nice(r.error):"If that email has an account, a reset link is on its way. Check your inbox and spam folder.",r.error?"err":"ok")}
async function resendConfirm(){const email=($("#iEmail").value||$("#uEmail").value).trim();
 if(!email)return say("Type your email first.");
 const r=await sb.auth.resend({type:"signup",email});
 say(r.error?nice(r.error):"Confirmation email sent. Check your inbox and spam folder.",r.error?"err":"ok")}
async function saveNewPass(){const a=$("#rPass").value,b=$("#rPass2").value,msg=$("#resetMsg");
 if(!pwOk(a))return msg.textContent="Use at least 8 characters, with a letter and a number.";
 if(a!==b)return msg.textContent="The two passwords don't match.";
 const r=await sb.auth.updateUser({password:a});
 if(r.error)return msg.textContent=r.error.message;
 $("#resetDlg").close();history.replaceState(null,"",location.pathname);toast("Password updated. You are signed in.")}
let lastUid;
async function setSession(s){session=s;const uid=s?.user?.id||null;$("#authBtn").textContent=s?"Sign out":"Sign in";$("#msgBtn").hidden=!s;$("#ordersBtn").hidden=!s;
 if(uid===lastUid)return;const first=lastUid===undefined;lastUid=uid;
 $("#adminBtn").hidden=true;$("#sellBtn").hidden=true;
 if(s)try{if((await api("me")).admin){$("#adminBtn").hidden=false;$("#sellBtn").hidden=false}}catch{}
 if(!(first&&!s))load()}
document.querySelectorAll("[data-show]").forEach(b=>b.onclick=()=>{const i=$("#"+b.dataset.show),t=i.type==="password";i.type=t?"text":"password";b.textContent=t?"Hide":"Show"});
function initAuth(){const {supabaseUrl:u,supabaseAnonKey:k}=window.PLAZA||{};if(!u||!k||!window.supabase)return;
 sb=window.supabase.createClient(u,k);
 sb.auth.onAuthStateChange((ev,s)=>{if(ev==="PASSWORD_RECOVERY")$("#resetDlg").showModal();setTimeout(()=>setSession(s),0)});
 $("#inForm").onsubmit=signIn;$("#upForm").onsubmit=signUp;$("#tabIn").onclick=()=>tab("in");$("#tabUp").onclick=()=>tab("up");
 $("#aForgot").onclick=forgot;$("#aResend").onclick=resendConfirm;$("#rSave").onclick=saveNewPass;$("#uPass").oninput=pwHint}
document.addEventListener("click",async e=>{const t=e.target;
 if(t.dataset.c){cat=t.dataset.c;sub="All";return render()}
 if(t.dataset.s){sub=t.dataset.s;return render()}
 if(t.dataset.add){const p=products.find(x=>x.id==t.dataset.add);return sizeOpts(p).length>1?openDetail(p.id):addToCart(p)}
 if(t.dataset.addd){const p=products.find(x=>x.id==t.dataset.addd),o=$("#dOpt");if(o&&!o.value)return toast("Please choose a size");addToCart(p,o?.value||"");return $("#detailDlg").close()}
 if(t.dataset.g){return $("#gMain").style.backgroundImage=`url('${photoUrl(t.dataset.g)}')`}
 if(t.dataset.rm){cart=cart.filter(i=>i.key!==t.dataset.rm);return renderCart()}
 if(t.dataset.rmpic){pics.splice(+t.dataset.rmpic,1);return drawPics()}
 if(t.dataset.del){if(!confirm("Delete this listing?"))return;try{await api("products?id="+t.dataset.del,{method:"DELETE"});toast("Listing deleted");await load();openAdmin()}catch(err){toast(err.message)}return}
 if(t.dataset.atab){atab=t.dataset.atab;athread=null;return drawAdmin()}
 if(t.dataset.thread){athread=t.dataset.thread;return drawAdmin()}
 if(t.dataset.aback!==undefined){athread=null;return drawAdmin()}
 if(t.dataset.areply!==undefined){const text=$("#aReply").value.trim();if(!text)return;try{await api("messages",{method:"POST",headers:J,body:JSON.stringify({text,thread_id:athread})});drawAdmin()}catch(e){$("#aErr").textContent=e.message}return}
 if(t.dataset.ost){try{await api("orders",{method:"PATCH",headers:J,body:JSON.stringify({id:+t.dataset.oid,status:t.dataset.ost})});toast("Order updated");drawAdmin()}catch(e){toast(e.message)}return}
 if(t.dataset.pay){const o=MY.find(x=>x.id==t.dataset.pay);return showPay(o,MYPAY)}
 if(t.dataset.msgp){const p=products.find(x=>x.id==t.dataset.msgp);$("#detailDlg").close();return openMsgs(`Hi! I'm interested in "${p.title}".`,p.id)}
 if(t.dataset.openmsg!==undefined){$("#payDlg").close();return openMsgs()}
 if(t.id==="pSend"){const err=$("#payErr");err.textContent="";try{await api("orders",{method:"PATCH",headers:J,body:JSON.stringify({id:+t.dataset.oid,pay_method:$("#pMethod").value,pay_ref:$("#pRef").value})});$("#payDlg").close();toast("Thanks! We'll confirm your payment soon.")}catch(e){err.textContent=e.message}return}
 if(t.dataset.close)return t.closest("dialog").close();
 const card=t.closest("[data-open]");if(card&&!t.closest("button"))openDetail(card.dataset.open);
});
$("#q").oninput=render;$("#countryFilter").onchange=e=>{ctry=e.target.value;render()};
$("#cartBtn").onclick=()=>{renderCart();$("#cartDlg").showModal()};
$("#sellBtn").onclick=()=>{if(!session){toast("Sign in first");return openAuth()}$("#sErr").textContent="";$("#sellDlg").showModal()};
$("#authBtn").onclick=()=>session?sb.auth.signOut():sb?openAuth():toast("Add your Supabase keys in public/config.js");
$("#sSave").onclick=async()=>{const b=$("#sSave"),err=$("#sErr");err.textContent="";
 const title=$("#sTitle").value.trim();if(!title||!(+$("#sPrice").value>0))return err.textContent="Add a title and a price.";
 b.disabled=true;b.textContent=pics.length?"Uploading photos…":"Publishing…";
 try{const images=[];
  for(let i=0;i<pics.length;i+=3){const k=await Promise.all(pics.slice(i,i+3).map(async p=>{const fd=new FormData();fd.append("file",await shrink(p.file),"photo.jpg");return (await api("upload",{method:"POST",body:fd})).key}));images.push(...k)}
  b.textContent="Publishing…";
  const attrs={};document.querySelectorAll("[data-attr]").forEach(i=>attrs[i.dataset.attr]=i.value.trim());
  await api("products",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,price:+$("#sPrice").value,category:$("#sCat").value,subcategory:$("#sSub").value,description:$("#sDesc").value,country:$("#sCountry").value,city:$("#sCity").value,attrs,images})});
  ["#sTitle","#sPrice","#sDesc","#sCity"].forEach(s=>$(s).value="");pics=[];drawPics();fillSubs();
  $("#sellDlg").close();toast("Listing published");load()}
 catch(e){err.textContent=e.message}finally{b.disabled=false;b.textContent="Publish listing"}};
$("#checkout").onclick=async()=>{
 if(!cart.length)return toast("Your cart is empty");
 if(!session){toast("Sign in to place your order");return openAuth()}
 try{const r=await api("orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:cart.map(i=>({id:i.id,qty:i.qty,option:i.option}))})});cart=[];renderCart();$("#cartDlg").close();showPay({id:r.id,total_cents:r.total_cents,currency:r.currency},r.pay)}catch(err){toast(err.message)}};
const STATUS={awaiting_payment:"Awaiting payment",payment_submitted:"Payment submitted",paid:"Paid",shipped:"Shipped",cancelled:"Cancelled"},J={"Content-Type":"application/json"};
let MY=[],MYPAY=null,msgListing=null,atab="orders",athread=null;
const lineTxt=i=>esc(i.title)+(i.option?" ("+esc(i.option)+")":"")+" × "+i.qty;
function showPay(o,pay){const cur=o.currency,ph=cur==="PHP"&&pay&&(pay.gcash||pay.bank),amt=money(o.total_cents,cur);
 $("#payBody").innerHTML=`<h2>Order #${o.id}</h2><p>Amount: <strong>${amt}</strong></p>`+(ph?`
 ${pay.gcash?`<div class="paybox"><strong>GCash</strong><br>Account name: ${esc(pay.gcash.name)}<br>Number: <span class="mono">${esc(pay.gcash.number)}</span></div>`:""}
 ${pay.bank?`<div class="paybox"><strong>Bank transfer</strong><br>Bank: ${esc(pay.bank.bank)}<br>Account name: ${esc(pay.bank.name)}<br>Account number: <span class="mono">${esc(pay.bank.number)}</span></div>`:""}
 <ol class="steps"><li>Send exactly ${amt}.</li><li>Copy the reference number on your receipt.</li><li>Enter it below. We'll confirm your payment and email you.</li></ol>
 <p class="note">Only pay to the details on this page. The store never asks for your OTP, MPIN or password.</p>
 <label>Paid with<select id="pMethod">${pay.gcash?'<option value="gcash">GCash</option>':""}${pay.bank?'<option value="bank">Bank transfer</option>':""}</select></label>
 <label>Reference number<input id="pRef" maxlength="40" autocomplete="off"></label><p id="payErr" class="msg err" role="alert"></p>
 <div class="row"><button class="ghost dark" data-close type="button">Pay later</button><button class="cta" id="pSend" data-oid="${o.id}" type="button">I've paid</button></div>`
 :`<p>The store owner will message you with payment options for your country. Please check Messages.</p><div class="row"><button class="ghost dark" data-close type="button">Close</button><button class="cta" data-openmsg type="button">Open Messages</button></div>`);
 if($("#ordersDlg").open)$("#ordersDlg").close();$("#payDlg").showModal()}
async function openOrders(){try{const r=await api("orders?mine=1");MY=r.orders;MYPAY=r.pay;
 $("#ordersBody").innerHTML=MY.length?MY.map(o=>`<div class="line"><span><strong>#${o.id}</strong> · ${new Date(o.created_at).toLocaleDateString()}<br><small>${STATUS[o.status]||o.status} · ${(o.items||[]).map(lineTxt).join(", ")}</small></span><span><strong>${money(o.total_cents,o.currency)}</strong>${["awaiting_payment","payment_submitted"].includes(o.status)?`<br><button data-pay="${o.id}" class="link" type="button">Pay / details</button>`:""}</span></div>`).join(""):"<p>No orders yet.</p>";
 $("#ordersDlg").showModal()}catch(e){toast(e.message)}}
const bub=(m,adm)=>`<div class="bub ${(adm?m.from_admin:!m.from_admin)?"me":"them"}">${m.listing_title&&!m.from_admin?`<small>About: ${esc(m.listing_title)}</small>`:""}${esc(m.body)}<small>${new Date(m.created_at).toLocaleString()}</small></div>`;
async function drawThread(){const m=await api("messages");$("#mList").innerHTML=m.length?m.map(x=>bub(x,false)).join(""):'<p class="note">No messages yet. Ask the store a question below.</p>';$("#mList").scrollTop=1e6}
async function openMsgs(prefill="",lid=null){if(!session){toast("Sign in first");return openAuth()}msgListing=lid;
 try{await drawThread();$("#mText").value=prefill;$("#mErr").textContent="";if(!$("#msgDlg").open)$("#msgDlg").showModal()}catch(e){toast(e.message)}}
async function sendMsg(){const b=$("#mSend"),err=$("#mErr"),text=$("#mText").value.trim();if(!text)return err.textContent="Write a message first.";
 b.disabled=true;err.textContent="";try{await api("messages",{method:"POST",headers:J,body:JSON.stringify({text,listing_id:msgListing})});$("#mText").value="";msgListing=null;await drawThread()}catch(e){err.textContent=e.message}finally{b.disabled=false}}
async function openAdmin(){athread=null;await drawAdmin();if(!$("#adminDlg").open)$("#adminDlg").showModal()}
async function drawAdmin(){try{
 const tabs=`<div class="tabs">${["orders","listings","messages"].map(t=>`<button type="button" data-atab="${t}" aria-selected="${t===atab}">${t[0].toUpperCase()+t.slice(1)}</button>`).join("")}</div>`;let body="";
 if(atab==="listings")body=products.map(p=>`<div class="line"><span>${esc(p.title)} (${money(p.price_cents,p.currency)})<br><small>${esc(p.category)}${p.subcategory?" › "+esc(p.subcategory):""} · ${esc(place(p))}</small></span><button data-del="${p.id}">Delete</button></div>`).join("")||"<p>No listings yet.</p>";
 else if(atab==="orders"){const o=await api("orders");body=o.length?o.map(r=>`<div class="line"><span><strong>#${r.id}</strong> ${esc(r.email||"")}<br><small>${STATUS[r.status]||r.status}${r.pay_ref?" · "+esc(r.pay_method)+" ref "+esc(r.pay_ref):""}<br>${(r.items||[]).map(lineTxt).join(", ")}</small></span><span><strong>${money(r.total_cents,r.currency)}</strong><br>${[["paid","Mark paid"],["shipped","Shipped"],["cancelled","Cancel"]].map(([s,l])=>`<button class="link" data-ost="${s}" data-oid="${r.id}" type="button">${l}</button>`).join(" · ")}</span></div>`).join(""):"<p>No orders yet.</p>"}
 else if(athread){const m=await api("messages?thread="+encodeURIComponent(athread));body=`<button class="link" data-aback type="button">← All messages</button><div class="msgs">${m.map(x=>bub(x,true)).join("")}</div><textarea id="aReply" rows="2" maxlength="1000" placeholder="Reply"></textarea><p id="aErr" class="msg err" role="alert"></p><div class="row"><button class="cta" data-areply type="button">Send reply</button></div>`}
 else{const t=await api("messages?threads=1");body=t.length?t.map(x=>`<div class="line"><span><strong>${esc(x.name||x.email||"Customer")}</strong>${x.unread?` <em>(${x.unread} new)</em>`:""}<br><small>${esc(x.last.slice(0,80))}</small></span><button class="link" data-thread="${esc(x.thread_id)}" type="button">Open</button></div>`).join(""):"<p>No messages yet.</p>"}
 $("#adminBody").innerHTML=tabs+body}catch(err){toast(err.message)}}
$("#adminBtn").onclick=openAdmin;$("#ordersBtn").onclick=openOrders;$("#msgBtn").onclick=()=>openMsgs();$("#mSend").onclick=sendMsg;
function shrink(file){return new Promise(res=>{const img=new Image();img.onload=()=>{const s=Math.min(1,800/Math.max(img.width,img.height)),c=document.createElement("canvas");
 c.width=img.width*s;c.height=img.height*s;c.getContext("2d").drawImage(img,0,0,c.width,c.height);c.toBlob(b=>res(b||file),"image/jpeg",.75)};img.onerror=()=>res(file);img.src=URL.createObjectURL(file)})}
$("#rulesBtn").onclick=()=>$("#rulesDlg").showModal();
$("#rulesLink").onclick=()=>$("#rulesDlg").showModal();
load();initAuth();
