const C=window.COUNTRIES,CAT=window.CATALOG,CATS=Object.keys(CAT),COND=window.CONDITIONS;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const LABEL={brand:"Brand",color:"Color",size:"Size(s)",condition:"Condition"},ORDER=["brand","color","size","condition"];
const HINT={brand:"e.g. Nike",color:"e.g. Black",size:"e.g. S, M, L (commas = buyer chooses)"};
const FM={},fm=cur=>FM[cur]||(FM[cur]=new Intl.NumberFormat(undefined,{style:"currency",currency:cur}));
const money=(c,cur="PHP")=>{const f=fm(cur);return f.format(c/10**f.resolvedOptions().maximumFractionDigits)};
const DN=(()=>{try{return new Intl.DisplayNames(undefined,{type:"region"})}catch{return null}})();
const cname=c=>{try{return DN.of(c)}catch{return c}};
const place=p=>[p.city,cname(p.country)].filter(Boolean).join(", ");
const imgs=p=>p.images?.length?p.images:(p.image_key?[p.image_key]:[]);
const sizeOpts=p=>String(p.attrs?.size||"").split(",").map(s=>s.trim()).filter(Boolean);
const stars=n=>`<span class="stars" role="img" aria-label="${n} out of 5 stars" style="--r:${Math.round(n/5*100)}%"></span>`;
const ago=t=>{const s=(Date.now()-new Date(t))/1000;return s<60?"now":s<3600?Math.floor(s/60)+"m":s<86400?Math.floor(s/3600)+"h":new Date(t).toLocaleDateString()};
const STATUS={awaiting_payment:"Awaiting payment",payment_submitted:"Payment submitted",paid:"Paid",shipped:"Shipped",cancelled:"Cancelled"},J={"Content-Type":"application/json"};
const lineTxt=i=>esc(i.title)+(i.option?" ("+esc(i.option)+")":"")+" × "+i.qty;
const live=!!window.PLAZA?.supabaseUrl;
const D=(id,title,p,category,subcategory,description,attrs={},city="Iloilo City")=>({id,title,price_cents:p,category,subcategory,description,attrs,images:[],country:"PH",city,currency:"PHP",rating:0,reviews:0});
const DEMO=[D(1,"Handwoven buri basket",45000,"Crafts & Handmade","Woven & Baskets","Sturdy market basket, woven in Iloilo.",{color:"Natural",size:"Medium"}),
 D(2,"Dried mango, 500g",32000,"Food & Drinks","Snacks","No added sugar. Packed weekly.",{size:"500g"},"Cebu City"),
 D(3,"Beaded tote bag",89000,"Fashion","Bags","Lined, with inner zip pocket.",{color:"Black",size:"Small, Large",condition:"New"},"Manila"),
 D(4,"Logo design (1 concept)",250000,"Services","Design & Creative","Delivered in 3 days as PNG and SVG.")];
let products=[],loaded=false,cat="All",sub="All",ctry="All",q="",pics=[],sb=null,session=null,me={admin:false},want=null;
let cart=JSON.parse(localStorage.getItem("cart")||"[]").map(i=>({...i,key:i.key||i.id+"|"}));
let MY=[],MYPAY=null,reviewed=new Set(),RV={},FB=0,pre={text:"",lid:null,title:""},MINE=[],EDIT=null,poll=null,lastId=0,thread=null,deferred=null;
const toast=m=>{const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),3200)};
const token=async()=>session?.access_token;
async function api(path,opts={}){const t=await token();
 const r=await fetch("/api/"+path,{...opts,headers:{...(opts.headers||{}),...(t?{Authorization:"Bearer "+t}:{})}});
 if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||"Something went wrong ("+r.status+")");return r.json()}
const debounce=(f,ms)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>f(...a),ms)}};
const names=Object.keys(C).sort((a,b)=>cname(a).localeCompare(cname(b)));
$("#countryFilter").innerHTML='<option value="All">All countries</option>'+names.map(c=>`<option value="${c}">${esc(cname(c))}</option>`).join("");
$("#sCountry").innerHTML=names.map(c=>`<option value="${c}">${esc(cname(c))}</option>`).join("");$("#sCountry").value="PH";

/* ---------- shop ---------- */
async function load(fresh){try{const r=await fetch("/api/products"+(fresh?"?fresh="+Date.now():""));if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||"Could not load listings");products=await r.json()}
 catch(e){products=live?[]:DEMO;if(live)toast(e.message)}loaded=true;renderGrid();if(curRoute==="product")showProduct(curArg);if(curRoute==="store")renderStore(curArg)}
function renderGrid(){
 $("#cats").innerHTML=["All",...CATS].map(c=>`<button type="button" aria-pressed="${c===cat}" data-c="${esc(c)}">${esc(c)}</button>`).join("");
 $("#subs").innerHTML=cat==="All"?"":["All",...CAT[cat].sub].map(s=>`<button type="button" aria-pressed="${s===sub}" data-s="${esc(s)}">${esc(s)}</button>`).join("");
 if(!loaded){$("#grid").innerHTML='<div class="skel card"></div>'.repeat(4);return}
 const list=products.filter(p=>(cat==="All"||p.category===cat)&&(sub==="All"||p.subcategory===sub)&&(ctry==="All"||p.country===ctry)&&(p.title+" "+p.description+" "+(p.attrs?.brand||"")).toLowerCase().includes(q));
 $("#empty").hidden=list.length>0;$("#count").textContent=list.length+(list.length===1?" item":" items");
 $("#grid").innerHTML=list.map(cardHtml).join("")}
const isMine=p=>!!(session&&p.seller_id&&p.seller_id===session.user.id);
function cardHtml(p,i){const im=imgs(p);return `<article class="card" style="--i:${Math.min(i,11)}"><a class="thumbwrap" href="/p/${p.id}" aria-label="${esc(p.title)}">${im[0]?`<img src="${photoUrl(im[0])}" alt="${esc(p.title)}" loading="lazy" decoding="async" width="400" height="300">`:`<div class="ph">${esc(p.subcategory||p.category)}</div>`}</a>
  <div class="body"><h3><a href="/p/${p.id}">${esc(p.title)}</a></h3><div class="meta">${p.reviews?`${stars(p.rating)} <small>(${p.reviews})</small>`:"<small>New</small>"}</div><span class="where">${esc(place(p))}</span><span class="price">${money(p.price_cents,p.currency)}</span>
  ${isMine(p)?'<button type="button" disabled>Your listing</button>':`<button type="button" data-add="${p.id}">${sizeOpts(p).length>1?"Choose size":"Add to cart"}</button>`}</div></article>`}
function showProduct(id){const el=$("#v-product"),p=products.find(x=>x.id==id);
 if(!loaded){el.innerHTML='<div class="skel big"></div>';return}
 if(!p){el.innerHTML='<p class="empty">This item is no longer available. <a href="#/">Back to shop</a></p>';return}
 document.title=p.title+" | Marketplace Plaza";const im=imgs(p),opts=sizeOpts(p),mine=isMine(p);
 el.innerHTML=`<div class="pwrap"><div class="gal"><div class="main">${im[0]?`<img id="gMain" src="${photoUrl(im[0])}" alt="${esc(p.title)}" fetchpriority="high" width="800" height="600">`:`<div class="ph">${esc(p.subcategory||p.category)}</div>`}</div>
 ${im.length>1?`<div class="thumbs">${im.map((k,i)=>`<button type="button" data-g="${esc(k)}" aria-label="Photo ${i+1}"><img src="${photoUrl(k)}" alt="" loading="lazy" width="60" height="60"></button>`).join("")}</div>`:""}</div>
 <div class="info"><p class="crumb">${esc(p.category)}${p.subcategory?" › "+esc(p.subcategory):""}</p><h1>${esc(p.title)}</h1>
 <div class="meta">${p.reviews?`${stars(p.rating)} <button type="button" class="link" data-scroll="reviews">${p.rating} · ${p.reviews} review${p.reviews>1?"s":""}</button>`:"<small>No reviews yet</small>"}</div>
 <div class="price big">${money(p.price_cents,p.currency)}</div>
 <p class="where">${p.seller_id?`Sold by <a href="#/s/${esc(p.seller_id)}"><b>${esc(p.seller_name||"Marketplace Plaza")}</b></a> · `:""}${esc(place(p))}</p>
 <dl class="attrs">${ORDER.filter(k=>p.attrs?.[k]&&!(k==="size"&&opts.length>1)).map(k=>`<dt>${LABEL[k]}</dt><dd>${esc(p.attrs[k])}</dd>`).join("")}</dl>
 ${opts.length>1&&!mine?`<label>Size<select id="dOpt"><option value="">Choose a size</option>${opts.map(o=>`<option>${esc(o)}</option>`).join("")}</select></label>`:""}
 <p class="desc">${esc(p.description)}</p>
 <div class="cta-row">${mine?'<a class="cta" href="#/shop/listings">Manage in My shop</a>':`<button class="cta" type="button" data-addd="${p.id}">Add to cart</button>${p.seller_id?`<button class="ghost dark" type="button" data-msgp="${p.id}">Message seller</button>`:""}`}<button class="ghost dark" type="button" data-share="${p.id}">Share</button></div>
 <ul class="trust"><li>Chat with the seller before you buy</li><li>Pay the seller directly by GCash, Maya or bank</li><li>Track your order and leave a review</li></ul></div></div>
 <section id="reviews" class="reviews"><h2>Reviews</h2><div id="rvBody"><div class="skel"></div></div></section>`;
 loadReviews(p.id)}
async function loadReviews(id){const box=$("#rvBody");try{const r=await(await fetch("/api/reviews?product="+id)).json(),s=r.summary||{count:0};if(!$("#rvBody"))return;
 $("#rvBody").innerHTML=!s.count?'<p class="note">No reviews yet. Buyers can review an item once their payment is confirmed.</p>':`<div class="rsum"><div class="big">${s.avg}<small>/5</small></div><div>${stars(s.avg)}<br><small>${s.count} review${s.count>1?"s":""}${s.recommend!==null&&s.recommend!==undefined?` · ${s.recommend}% recommend`:""}</small></div>
  <div class="bars">${s.stars.map((n,i)=>`<div><span>${5-i}★</span><i style="--w:${n/s.count*100}%"></i><span>${n}</span></div>`).join("")}</div>
  <div class="subs">${[["quality","Item as described"],["communication","Seller communication"],["delivery","Delivery and packaging"]].filter(([k])=>s[k]).map(([k,l])=>`<div>${l}<b>${s[k]}</b></div>`).join("")}</div></div>`
  +(r.items||[]).map(v=>`<article class="rv"><div>${stars(v.rating)} <b>${esc(v.buyer_name)}</b> <small>${new Date(v.created_at).toLocaleDateString()} · Verified purchase</small></div>${v.comment?`<p>${esc(v.comment)}</p>`:""}${me.admin?`<button type="button" class="link" data-delrv="${v.id}">Delete review</button>`:""}</article>`).join("")}
 catch{if(box)box.innerHTML='<p class="note">Reviews could not be loaded.</p>'}}
function addToCart(p,opt=""){const cur=p.currency||"PHP",o=opt||(sizeOpts(p).length===1?sizeOpts(p)[0]:"");
 if(cart.length&&cart[0].currency!==cur)return toast("Your cart holds one currency at a time. Check out first, then add this item.");
 const key=p.id+"|"+o,i=cart.find(x=>x.key===key);i?i.qty=Math.min(20,i.qty+1):cart.push({key,id:p.id,title:p.title,option:o,price_cents:p.price_cents,currency:cur,qty:1});renderCart();toast("Added to cart")}
function renderCart(){cart=cart.filter(i=>i.qty>0);localStorage.setItem("cart",JSON.stringify(cart));const n=cart.reduce((a,i)=>a+i.qty,0);
 for(const s of["#cartCount","#cartCount2"]){const e=$(s),old=+e.textContent;e.textContent=n;e.hidden=!n;if(n>old){e.classList.remove("bump");void e.offsetWidth;e.classList.add("bump")}}if(curRoute==="cart")renderCartPage()}
const DELIV=[["pickup","Pickup","collect it from the seller"],["meetup","Meetup","agree on a place and time in chat"],["digital","Digital delivery","files or links sent by message"],["courier","Courier","shipping arranged with the seller in chat"]];
const DELN={pickup:"Pickup",meetup:"Meetup",digital:"Digital delivery",courier:"Courier (arranged in chat)"};let DEL={method:"pickup",note:""};
function renderCartPage(){const cur=cart[0]?.currency||"PHP",total=cart.reduce((s,i)=>s+i.price_cents*i.qty,0);
 $("#v-cart").innerHTML=cart.length?`<div class="list">${cart.map(i=>`<div class="row-item"><div><b>${esc(i.title)}</b>${i.option?`<br><small>Size: ${esc(i.option)}</small>`:""}</div>
  <div class="qty"><button type="button" data-q="-1" data-k="${esc(i.key)}" aria-label="Decrease">−</button><span>${i.qty}</span><button type="button" data-q="1" data-k="${esc(i.key)}" aria-label="Increase">+</button></div>
  <div class="amt">${money(i.price_cents*i.qty,i.currency)}</div><button type="button" class="link" data-rm="${esc(i.key)}">Remove</button></div>`).join("")}</div>
  <div class="formblock"><label>How do you want to receive it?<select id="dMethod">${DELIV.map(([v,l,d])=>`<option value="${v}"${DEL.method===v?" selected":""}>${l}: ${d}</option>`).join("")}</select></label>
  <label>Note to the seller (optional)<input id="dNote" maxlength="200" placeholder="e.g. Meetup at the plaza, Saturday 3 PM" value="${esc(DEL.note)}"></label></div>
  <div class="sumbar"><span>Total</span><strong>${money(total,cur)}</strong></div><button id="checkout" class="cta wide" type="button">Place order</button><p id="coErr" class="msg err" role="alert"></p><p class="note">After you place your order you will see how to pay by GCash, Maya or bank transfer.</p>`
  :'<p class="empty">Your cart is empty. <a href="#/">Start shopping</a></p>'}

/* ---------- orders, payment, reviews ---------- */
function showPay(o,pay){const cur=o.currency,ms=pay?[["gcash","GCash"],["maya","Maya"],["bank","Bank transfer"]].filter(([k])=>pay[k]):[],ph=cur==="PHP"&&ms.length,amt=money(o.total_cents,cur);
 const box=k=>{const x=pay[k];return k==="bank"?`<div class="paybox"><strong>Bank transfer</strong><br>Bank: ${esc(x.bank)}<br>Account name: ${esc(x.name)}<br>Account number: <span class="mono">${esc(x.number)}</span></div>`:`<div class="paybox"><strong>${k==="gcash"?"GCash":"Maya"}</strong><br>Account name: ${esc(x.name)}<br>Number: <span class="mono">${esc(x.number)}</span></div>`};
 $("#payBody").innerHTML=`<h2>Order #${o.id}</h2><p>Amount: <strong>${amt}</strong></p>`+(ph?`${ms.map(([k])=>box(k)).join("")}
 <ol class="steps"><li>Send exactly ${amt}.</li><li>Take a screenshot of your receipt.</li><li>Upload it below or type the reference number. We'll confirm your payment and email you.</li></ol>
 <p class="note">Only pay to the details on this page. The store never asks for your OTP, MPIN or password.</p>
 <label>Paid with<select id="pMethod">${ms.map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select></label>
 <label>Receipt screenshot<input id="pProof" type="file" accept="image/*"></label>
 <label>Reference number (optional if you upload the receipt)<input id="pRef" maxlength="40" autocomplete="off"></label><p id="payErr" class="msg err" role="alert"></p>
 <div class="row"><button class="ghost dark" data-close type="button">Pay later</button><button class="cta" id="pSend" data-oid="${o.id}" type="button">I've paid</button></div>`
 :`<p>Please message the seller to agree on a payment method for your country.</p><div class="row"><button class="ghost dark" data-close type="button">Close</button><button class="cta" data-openmsg="${esc(o.seller_id||"")}" type="button">Message the seller</button></div>`);
 $("#payDlg").showModal()}
async function renderOrders(){const el=$("#v-orders");el.innerHTML='<div class="skel big"></div>';
 try{const [r,rv]=await Promise.all([api("orders?mine=1"),api("reviews?mine=1")]);if(curRoute!=="orders")return;MY=r.orders;reviewed=new Set(rv.map(x=>x.order_id+":"+x.product_id));
 el.innerHTML=MY.length?MY.map(o=>{const st=["awaiting_payment","payment_submitted","paid","shipped"].indexOf(o.status);
  return `<article class="ord"><header><b>Order #${o.id}</b><span class="note">${esc(o.seller_name||"")}</span><small>${new Date(o.created_at).toLocaleDateString()}</small><strong>${money(o.total_cents,o.currency)}</strong></header>
  ${o.status==="cancelled"?'<p class="badge">Cancelled</p>':`<ol class="prog">${["Placed","Payment sent","Paid","Ready or shipped"].map((l,i)=>`<li class="${i<=st?"on":""}">${l}</li>`).join("")}</ol>`}
  <ul class="its">${(o.items||[]).map(i=>`<li>${lineTxt(i)}${["paid","shipped"].includes(o.status)&&i.id?(reviewed.has(o.id+":"+i.id)?' <small class="ok">Reviewed</small>':` <button type="button" class="link" data-rate="${o.id}:${i.id}:${esc(i.title)}">Write a review</button>`):""}</li>`).join("")}</ul>
  <p class="note">Delivery: ${esc(DELN[o.delivery_method]||"Pickup")}${o.delivery_note?" · "+esc(o.delivery_note):""}${o.has_proof?" · Receipt uploaded":""}</p>
  ${["awaiting_payment","payment_submitted"].includes(o.status)?`<button type="button" class="ghost dark" data-pay="${o.id}">${o.status==="awaiting_payment"?"Pay now":"Payment details"}</button>`:""}</article>`}).join(""):'<p class="empty">No orders yet. <a href="#/">Browse items</a></p>'}
 catch(e){el.innerHTML=`<p class="empty">${esc(e.message)}</p>`}}
const PICKS=[["r","Overall rating *"],["q","Item as described"],["c","Seller communication"],["d","Delivery and packaging"]];
function drawPicks(){$("#rvPicks").innerHTML=PICKS.map(([k,l])=>`<div class="pick"><span>${l}</span><div>${[1,2,3,4,5].map(n=>`<button type="button" data-star="${n}" data-rk="${k}" class="${RV[k]>=n?"on":""}" aria-label="${n} star${n>1?"s":""}">★</button>`).join("")}</div></div>`).join("")
 +`<div class="pick"><span>Would you recommend it?</span><div><button type="button" data-rec="1" class="pill ${RV.rec===true?"on":""}">Yes</button><button type="button" data-rec="0" class="pill ${RV.rec===false?"on":""}">No</button></div></div>`}
function openReview(oid,pid,title){RV={oid,pid,r:0,q:0,c:0,d:0,rec:null};$("#rvTitle").textContent=title;$("#rvText").value="";$("#rvErr").textContent="";drawPicks();$("#reviewDlg").showModal()}
function drawFb(){$("#fbStars").innerHTML=`<span>How is your experience?</span><div>${[1,2,3,4,5].map(n=>`<button type="button" data-star="${n}" data-rk="fb" class="${FB>=n?"on":""}" aria-label="${n} star${n>1?"s":""}">★</button>`).join("")}</div>`}
function openFb(){FB=0;drawFb();$("#fbText").value="";$("#fbErr").textContent="";$("#fbEmail").value=session?.user?.email||"";$("#fbDlg").showModal()}

/* ---------- messages (private chats between a buyer and a seller) ---------- */
let myRole="buyer";
const bub=m=>{const mine=(myRole==="seller")===m.from_admin;return `<div class="bub ${mine?"me":"them"}">${m.listing_title&&!m.from_admin?`<span class="ctx">About: ${esc(m.listing_title)}</span>`:""}${esc(m.body)}<small>${new Date(m.created_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</small></div>`};
async function renderMessages(arg){const el=$("#v-messages");
 if(arg.startsWith("to:")){arg=session.user.id+":"+arg.slice(3);curArg=arg;history.replaceState(null,"","#/messages/"+encodeURIComponent(arg))}
 if(!arg){el.innerHTML='<div class="skel big"></div>';
  try{const t=await api("messages?threads=1");if(curRoute!=="messages"||curArg)return;
   el.innerHTML=t.length?`<div class="inbox">${t.map(x=>`<a class="conv" href="#/messages/${encodeURIComponent(x.thread_id)}"><div class="av">${esc((x.name||"?")[0].toUpperCase())}</div><div class="cm"><b>${esc(x.name||"Chat")}${x.unread?` <em>${x.unread} new</em>`:""}</b><small>${esc(x.last)}</small></div><small>${ago(x.at)}</small></a>`).join("")}</div>`:'<p class="empty">No conversations yet. Open an item and tap Message seller, or wait for a buyer to write to you.</p>'}
  catch(e){el.innerHTML=`<p class="empty">${esc(e.message)}</p>`}pollUnread();return}
 thread=arg;document.body.classList.add("inchat");
 el.innerHTML=`<div class="chat"><div class="chead"><div class="av" id="cAv">?</div><div><b id="cName">Chat</b><small id="cSub">Private conversation</small></div></div>
  <div id="mList" class="mlist" aria-live="polite"></div><div class="composer"><textarea id="mText" rows="1" maxlength="1000" placeholder="Write a message" aria-label="Message"></textarea><button id="mSend" class="cta" type="button">Send</button></div><p id="mErr" class="msg err" role="alert"></p></div>`;
 lastId=0;if(pre.text)$("#mText").value=pre.text;
 try{await pull(true)}catch(e){$("#mErr").textContent=e.message}
 if(curRoute==="messages"){startPoll();(matchMedia("(hover:hover)").matches&&$("#mText")?.focus({preventScroll:true}))}pollUnread()}
async function pull(first){const r=await api("messages?thread="+encodeURIComponent(thread)+"&after="+lastId);if(curRoute!=="messages")return;
 const box=$("#mList");if(!box)return;myRole=r.role||myRole;
 if(first&&r.who){const n=r.who.name||"Chat";$("#cName").textContent=n;$("#cAv").textContent=n[0].toUpperCase();$("#cSub").textContent=myRole==="buyer"?"Seller":"Buyer"}
 const items=r.items||[];
 if(!items.length){if(first)box.innerHTML='<p class="note center">No messages yet. Say hello.</p>';return}
 const near=box.scrollHeight-box.scrollTop-box.clientHeight<90;box.querySelector(".note")?.remove();
 box.insertAdjacentHTML("beforeend",items.map(bub).join(""));lastId=items[items.length-1].id;
 if(first||near)box.scrollTop=box.scrollHeight;if(!first)pollUnread()}
const startPoll=()=>{stopPoll();poll=setInterval(()=>{if(!document.hidden&&curRoute==="messages"&&curArg)pull(false).catch(()=>{})},6000)};
const stopPoll=()=>{clearInterval(poll);poll=null};
async function sendMsg(){const t=$("#mText"),b=$("#mSend"),err=$("#mErr"),text=t.value.trim();if(!text)return;b.disabled=true;err.textContent="";
 try{await api("messages",{method:"POST",headers:J,body:JSON.stringify({text,thread_id:thread,listing_id:pre.lid,listing_title:pre.title})});t.value="";t.style.height="";pre={text:"",lid:null,title:""};await pull(false)}
 catch(e){err.textContent=e.message}finally{b.disabled=false;if(matchMedia("(hover:hover)").matches)t.focus()}}
async function pollUnread(){if(!session)return;try{const r=await api("messages?unread=1");$$(".mdot").forEach(d=>{d.hidden=!r.n;d.textContent=r.n>9?"9+":r.n})}catch{}}

/* ---------- sell (owner) ---------- */
function fillCats(){$("#sCat").innerHTML=CATS.map(c=>`<option>${esc(c)}</option>`).join("");fillSubs()}
function fillSubs(){const c=CAT[$("#sCat").value];$("#sSub").innerHTML=c.sub.map(s=>`<option>${esc(s)}</option>`).join("");
 $("#sAttrs").innerHTML=c.fields.map(f=>f==="condition"?`<label>Condition<select data-attr="condition">${COND.map(x=>`<option>${x}</option>`).join("")}</select></label>`:`<label>${LABEL[f]}<input data-attr="${f}" maxlength="${f==="size"?60:40}" placeholder="${HINT[f]}"></label>`).join("")}
function drawPics(){$("#sThumbs").innerHTML=pics.map((p,i)=>`<div class="pic" style="background-image:url('${p.url}')"><button type="button" data-rmpic="${i}" aria-label="Remove photo">×</button></div>`).join("");$("#picCount").textContent=pics.length+"/10"}
function renderSell(){$("#sErr").textContent="";if(me.seller){$("#sCountry").value=me.seller.country||"PH";$("#sCur").textContent=C[$("#sCountry").value];if(!$("#sCity").value)$("#sCity").value=me.seller.city||""}}
fillCats();$("#sCat").onchange=fillSubs;$("#sCountry").onchange=()=>$("#sCur").textContent=C[$("#sCountry").value];
$("#sImgs").onchange=e=>{for(const f of e.target.files){if(pics.length>=10){toast("Maximum of 10 photos");break}if(f.type.startsWith("image/"))pics.push({file:f,url:URL.createObjectURL(f)})}e.target.value="";drawPics()};
if(!window.PLAZA?.photos)$("#sImgs").closest("label").style.display="none";
function shrink(file,max=800,q=.75){return new Promise(res=>{const img=new Image();img.onload=()=>{const s=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement("canvas");
 c.width=img.width*s;c.height=img.height*s;c.getContext("2d").drawImage(img,0,0,c.width,c.height);c.toBlob(b=>res(b||file),"image/jpeg",q)};img.onerror=()=>res(file);img.src=URL.createObjectURL(file)})}
async function saveListing(){const b=$("#sSave"),err=$("#sErr");err.textContent="";
 const title=$("#sTitle").value.trim();if(!title||!(+$("#sPrice").value>0))return err.textContent="Add a title and a price.";
 b.disabled=true;b.textContent=pics.length?"Uploading photos…":"Publishing…";
 try{const images=[];
  for(let i=0;i<pics.length;i+=3){const k=await Promise.all(pics.slice(i,i+3).map(async p=>{const fd=new FormData();fd.append("file",await shrink(p.file),"photo.jpg");return (await api("upload",{method:"POST",body:fd})).key}));images.push(...k)}
  b.textContent="Publishing…";const attrs={};$$("[data-attr]").forEach(i=>attrs[i.dataset.attr]=i.value.trim());
  await api("products",{method:"POST",headers:J,body:JSON.stringify({title,price:+$("#sPrice").value,category:$("#sCat").value,subcategory:$("#sSub").value,description:$("#sDesc").value,country:$("#sCountry").value,city:$("#sCity").value,attrs,images})});
  ["#sTitle","#sPrice","#sDesc","#sCity"].forEach(s=>$(s).value="");pics=[];drawPics();fillSubs();toast("Listing published");location.hash="#/shop/listings";load(true)}
 catch(e){err.textContent=e.message}finally{b.disabled=false;b.textContent="Publish listing"}}

/* ---------- my shop, public shop, admin, account ---------- */
const BADGE={active:"Live",sold:"Sold",hidden:"Hidden"};
const ordRow=(r,sales)=>`<div class="line"><span><strong>#${r.id}</strong>${r.email?" "+esc(r.email):""} · ${STATUS[r.status]||r.status}${r.pay_method?" · "+esc(r.pay_method)+(r.pay_ref?" ref "+esc(r.pay_ref):""):""}${r.proof_url?` · <a href="${esc(r.proof_url)}" target="_blank" rel="noopener">View receipt</a>`:""}<br><small>${(r.items||[]).map(lineTxt).join(", ")}<br>Delivery: ${esc(DELN[r.delivery_method]||"Pickup")}${r.delivery_note?" · "+esc(r.delivery_note):""}</small></span>
 <span class="acts2"><strong>${money(r.total_cents,r.currency)}</strong>${sales&&r.buyer_id?`<br><a class="link" href="#/messages/${encodeURIComponent(r.buyer_id+":"+session.user.id)}">Message buyer</a>`:""}<br>${[["paid","Mark paid"],["shipped","Ready or shipped"],["cancelled","Cancel"]].map(([st,l])=>`<button type="button" class="link" data-ost="${st}" data-oid="${r.id}">${l}</button>`).join(" · ")}</span></div>`;
async function renderShop(tab){const el=$("#v-shop");tab=tab||(me.seller?"listings":"profile");
 const tabs=`<div class="tabs">${[["listings","Listings"],["sales","Sales"],["profile","Shop profile"]].map(([t,l])=>`<a href="#/shop/${t}" aria-selected="${t===tab}">${l}</a>`).join("")}</div>`;
 el.innerHTML=tabs+'<div class="skel big"></div>';let body="";
 try{
  if(tab==="listings"){MINE=await api("products?mine=1");body=`<div class="row split"><span class="note">${MINE.length} listing${MINE.length===1?"":"s"}</span><a class="cta" href="#/sell">+ New listing</a></div>`+(MINE.length?MINE.map(p=>{const st=p.status||"active",im=imgs(p)[0];return `<div class="line li"><span class="lthumb"${im?` style="background-image:url('${photoUrl(im)}')"`:""}></span><span class="lt"><a href="/p/${p.id}"><b>${esc(p.title)}</b></a><br><small>${money(p.price_cents,p.currency)} · <span class="badge ${st}">${BADGE[st]||st}</span></small></span>
   <span class="acts"><button type="button" class="link" data-edit="${p.id}">Edit</button><button type="button" class="link" data-pst="${p.id}:${st==="sold"?"active":"sold"}">${st==="sold"?"Relist":"Mark sold"}</button><button type="button" class="link" data-pst="${p.id}:${st==="hidden"?"active":"hidden"}">${st==="hidden"?"Show":"Hide"}</button><button type="button" class="link danger" data-del="${p.id}">Delete</button></span></div>`}).join(""):'<p class="empty">No listings yet. Tap New listing to sell your first item.</p>')}
  else if(tab==="sales"){const o=await api("orders?sales=1");body=o.length?o.map(r=>ordRow(r,true)).join(""):'<p class="empty">No sales yet. Orders for your items will appear here.</p>'}
  else{const sp=await api("seller"),v=x=>esc(x||""),g=sp?.pay?.gcash||{},m=sp?.pay?.maya||{},bk=sp?.pay?.bank||{};
   body=`<div class="formcard"><h2>${sp?"Shop profile":"Set up your shop"}</h2><p class="note">Buyers see your shop name and city. Your payment details are shown only to buyers who place an order with you.</p>
   <label>Shop name<input id="spName" maxlength="40" value="${v(sp?.shop_name)}"></label>
   <div class="g2"><label>Country<select id="spCountry">${names.map(c=>`<option value="${c}"${(sp?.country||me.seller?.country||"PH")===c?" selected":""}>${esc(cname(c))}</option>`).join("")}</select></label><label>City (optional)<input id="spCity" maxlength="60" value="${v(sp?.city)}"></label></div>
   <h3>How buyers pay you</h3><p class="note">Add at least one.</p>
   <div class="g2"><label>GCash name<input id="pgName" value="${v(g.name)}"></label><label>GCash number<input id="pgNum" inputmode="numeric" placeholder="09XXXXXXXXX" value="${v(g.number)}"></label></div>
   <div class="g2"><label>Maya name<input id="pmName" value="${v(m.name)}"></label><label>Maya number<input id="pmNum" inputmode="numeric" placeholder="09XXXXXXXXX" value="${v(m.number)}"></label></div>
   <div class="g2"><label>Bank<input id="pbBank" placeholder="e.g. BDO" value="${v(bk.bank)}"></label><label>Account name<input id="pbName" value="${v(bk.name)}"></label></div>
   <label>Account number<input id="pbNum" inputmode="numeric" value="${v(bk.number)}"></label>
   ${sp?"":'<label class="check"><input id="spAgree" type="checkbox"> I agree to the <a href="/terms.html" target="_blank" rel="noopener">Terms</a> for sellers</label>'}
   <p id="spErr" class="msg err" role="alert"></p><div class="row"><button id="spSave" class="cta" type="button">Save shop</button></div></div>`}
 }catch(e){body=`<p class="empty">${esc(e.message)}</p>`}
 if(curRoute==="shop")el.innerHTML=tabs+`<div class="adminbody">${body}</div>`}
async function saveShop(){const b=$("#spSave"),err=$("#spErr"),g=id=>$(id).value.trim();err.textContent="";const isNew=!me.seller;b.disabled=true;
 const pay={gcash:{name:g("#pgName"),number:g("#pgNum")},maya:{name:g("#pmName"),number:g("#pmNum")},bank:{bank:g("#pbBank"),name:g("#pbName"),number:g("#pbNum")}};
 try{await api("seller",{method:"POST",headers:J,body:JSON.stringify({shop_name:g("#spName"),country:$("#spCountry").value,city:g("#spCity"),pay,agree:$("#spAgree")?$("#spAgree").checked:true})});
  me=await api("me");toast("Shop saved");location.hash=isNew?"#/sell":"#/shop/listings"}
 catch(e){err.textContent=e.message}finally{b.disabled=false}}
function openEdit(p){EDIT=p;const d=fm(p.currency).resolvedOptions().maximumFractionDigits;$("#edTitle").value=p.title;$("#edPrice").value=(p.price_cents/10**d).toFixed(d);$("#edCur").textContent=p.currency;$("#edDesc").value=p.description||"";$("#edErr").textContent="";$("#editDlg").showModal()}
async function saveEdit(){const b=$("#edSave"),err=$("#edErr");err.textContent="";b.disabled=true;
 try{await api("products",{method:"PATCH",headers:J,body:JSON.stringify({id:EDIT.id,title:$("#edTitle").value,price:+$("#edPrice").value,description:$("#edDesc").value})});$("#editDlg").close();toast("Listing updated");load(true);renderShop("listings")}
 catch(e){err.textContent=e.message}finally{b.disabled=false}}
async function renderStore(id){const el=$("#v-store");
 if(!loaded){el.innerHTML='<div class="skel big"></div>';return}
 try{const s=await(await fetch("/api/seller?id="+encodeURIComponent(id))).json();if(s.error)throw new Error(s.error);if(curRoute!=="store")return;
  const list=products.filter(p=>p.seller_id===id);document.title=s.shop_name+" | Marketplace Plaza";
  el.innerHTML=`<div class="shophead"><div class="av big">${esc(s.shop_name[0].toUpperCase())}</div><div class="grow"><h1>${esc(s.shop_name)}</h1><p class="note">${esc([s.city,cname(s.country)].filter(Boolean).join(", "))} · ${s.reviews?`${stars(s.rating)} ${s.rating} (${s.reviews})`:"New shop"} · ${list.length} item${list.length===1?"":"s"}</p></div>${session&&session.user.id!==id?`<a class="ghost dark" href="#/messages/to:${esc(id)}">Message</a>`:""}</div>
  <div class="grid">${list.map(cardHtml).join("")||'<p class="empty">No items for sale right now.</p>'}</div>`}
 catch(e){el.innerHTML=`<p class="empty">${esc(e.message)}</p>`}}
async function renderAdmin(tab){tab=tab||"orders";const el=$("#v-admin");
 const tabs=`<div class="tabs">${[["orders","Orders"],["listings","Listings"],["sellers","Shops"],["feedback","Feedback"],["setup","Setup check"]].map(([t,l])=>`<a href="#/admin/${t}" aria-selected="${t===tab}">${l}</a>`).join("")}</div>`;
 el.innerHTML=tabs+'<div class="skel big"></div>';let body="";
 try{
  if(tab==="listings")body=products.map(p=>`<div class="line"><span>${esc(p.title)} (${money(p.price_cents,p.currency)})<br><small>${esc(p.seller_name||"")} · ${esc(p.category)} · ${esc(place(p))}</small></span><button type="button" class="link danger" data-del="${p.id}">Delete</button></div>`).join("")||'<p class="empty">No listings yet.</p>';
  else if(tab==="orders"){const o=await api("orders?all=1");body=o.length?o.map(r=>ordRow(r,false)).join(""):'<p class="empty">No orders yet.</p>'}
  else if(tab==="sellers"){const sl=await api("seller?all=1");body=sl.length?sl.map(x=>`<div class="line"><span><a href="#/s/${esc(x.user_id)}"><b>${esc(x.shop_name)}</b></a> ${x.suspended?'<span class="badge hidden">Suspended</span>':""}<br><small>${esc([x.city,cname(x.country)].filter(Boolean).join(", "))} · ${x.items} item${x.items===1?"":"s"}</small></span><button type="button" class="link" data-susp="${esc(x.user_id)}:${x.suspended?0:1}">${x.suspended?"Restore":"Suspend"}</button></div>`).join(""):'<p class="empty">No shops yet.</p>'}
  else if(tab==="feedback"){const f=await api("feedback");body=f.length?f.map(x=>`<div class="line"><span>${x.rating?stars(x.rating)+" ":""}<b>${esc(x.email||"Visitor")}</b> <small>${new Date(x.created_at).toLocaleDateString()}</small><br>${esc(x.message)}</span></div>`).join(""):'<p class="empty">No feedback yet.</p>'}
  else{const h=await api("health"),ok=v=>v===true||String(v).startsWith("ok"),row=(k,v,hint)=>`<div class="line"><span>${ok(v)?"✓":"✗"} <b>${esc(k)}</b>${ok(v)?"":`<br><small>${esc(v===false?"missing":String(v))} — ${hint}</small>`}</span></div>`;
   body="<h3>Database</h3>"+Object.entries(h.tables).map(([k,v])=>row(k,v,"run schema.sql in Supabase")).join("")+"<h3>Storage</h3>"+row("photos bucket",h.storage,"run schema.sql in Supabase")+row("receipts bucket (private)",h.proofs,"run schema.sql in Supabase")+"<h3>Cloudflare settings</h3>"+Object.entries(h.env).map(([k,v])=>row(k,v,"add it under Variables and Secrets, then redeploy")).join("")}
 }catch(e){body=`<p class="empty">${esc(e.message)}</p>`}
 if(curRoute==="admin")el.innerHTML=tabs+`<div class="adminbody">${body}</div>`}
function renderAccount(){const u=session?.user,nm=u?.user_metadata?.full_name||"";
 $("#v-account").innerHTML=`<div class="acct"><div class="av big">${esc((nm||u?.email||"?")[0].toUpperCase())}</div><b>${esc(nm||"Welcome")}</b><small>${esc(u?.email||"")}</small>${me.admin?'<span class="badge active">Admin</span>':""}${me.seller?`<small>Shop: ${esc(me.seller.shop_name)}</small>`:""}</div>
 <div class="menu"><a href="#/orders">My orders</a><a href="#/messages">Messages<b class="mdot" hidden></b></a><a href="#/shop">${me.seller?"My shop":"Open your shop"}</a><a href="#/sell">Sell an item</a>${me.admin?'<a href="#/admin">Admin</a>':""}
 <button type="button" data-fb>Send feedback</button>${deferred?'<button type="button" data-install>Install the app</button>':""}<button type="button" class="danger" data-signout>Sign out</button></div>`;pollUnread()}

/* ---------- auth state, routing ---------- */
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
 if(!$("#uAgree").checked)return say("Please agree to the Terms and Privacy Policy to continue.");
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

let lastUid,authReady=!live;
async function setSession(s){session=s;const uid=s?.user?.id||null;
 $("#authBtn").textContent=s?"Sign out":"Sign in";$$("[data-auth]").forEach(a=>a.hidden=!s);
 const changed=uid!==lastUid;
 if(changed){lastUid=uid;me={admin:false,seller:null};if(s)try{me=await api("me")}catch{}$$("[data-admin]").forEach(a=>a.hidden=!me.admin);if(loaded)renderGrid()}
 const first=!authReady;authReady=true;
 if(s&&want){location.hash=want;want=null}
 if(changed||first)route();
 if(s&&changed)pollUnread()}
const VIEWS=["home","product","store","cart","orders","messages","shop","sell","admin","account"],AUTHED=["orders","messages","shop","sell","admin","account"];
const TITLES={product:"Item",store:"Shop",cart:"Your cart",orders:"My orders",messages:"Messages",shop:"My shop",sell:"New listing",admin:"Admin",account:"Account"};
let curRoute="home",curArg="",homeY=0;
function route(){
 const parts=location.hash.replace(/^#\/?/,"").split("/"),p0=parts[0]==="p"?"product":parts[0]==="s"?"store":parts[0],name=VIEWS.includes(p0)?p0:"home";let arg=parts.slice(1).join("/");try{arg=decodeURIComponent(arg)}catch{}
 if(AUTHED.includes(name)){
  if(!authReady)return;
  if(!session){want=location.hash;location.hash="#/";if(sb)openAuth();else toast("Sign-in isn't set up yet. Add your Supabase keys in config.js");return}
  if(name==="admin"&&!me.admin){toast("That page is for the site admin.");location.hash="#/";return}
  if(name==="sell"&&!me.seller&&!me.admin){toast("Set up your shop first, then add your first listing.");location.hash="#/shop/profile";return}
  if((name==="sell"||name==="shop")&&me.seller?.suspended){toast("Your shop is suspended. Please contact support.");location.hash="#/";return}
 }
 stopPoll();document.body.classList.remove("inchat");if(curRoute==="home"&&name!=="home")homeY=scrollY;
 curRoute=name;curArg=arg;VIEWS.forEach(v=>$("#v-"+v).hidden=v!==name);
 $("#topbar").hidden=name==="home";$("#barTitle").textContent=TITLES[name]||"";
 $$(".tabbar a").forEach(a=>a.classList.toggle("on",a.dataset.r===(name==="product"||name==="store"?"home":name)));
 $$(".nav a.nl").forEach(a=>a.classList.toggle("on",a.getAttribute("href")==="#/"+name));
 document.title=name==="home"?"Marketplace Plaza | Shop local, buy directly":(TITLES[name]||"Marketplace Plaza")+" | Marketplace Plaza";
 if(name==="product")showProduct(arg);else if(name==="store")renderStore(arg);else if(name==="cart")renderCartPage();else if(name==="orders")renderOrders();else if(name==="messages")renderMessages(arg);
 else if(name==="shop")renderShop(arg);else if(name==="admin")renderAdmin(arg);else if(name==="sell")renderSell();else if(name==="account")renderAccount();
 scrollTo(0,name==="home"?homeY:0)}
document.querySelectorAll("[data-show]").forEach(b=>b.onclick=()=>{const i=$("#"+b.dataset.show),t=i.type==="password";i.type=t?"text":"password";b.textContent=t?"Hide":"Show"});
function initAuth(){const {supabaseUrl:u,supabaseAnonKey:k}=window.PLAZA||{};if(!u||!k||!window.supabase)return;
 sb=window.supabase.createClient(u,k);
 sb.auth.onAuthStateChange((ev,s)=>{if(ev==="PASSWORD_RECOVERY")$("#resetDlg").showModal();setTimeout(()=>setSession(s),0)});
 $("#inForm").onsubmit=signIn;$("#upForm").onsubmit=signUp;$("#tabIn").onclick=()=>tab("in");$("#tabUp").onclick=()=>tab("up");
 $("#aForgot").onclick=forgot;$("#aResend").onclick=resendConfirm;$("#rSave").onclick=saveNewPass;$("#uPass").oninput=pwHint}
$("#back").onclick=()=>{location.hash=curRoute==="messages"&&curArg?"#/messages":"#/"};
addEventListener("hashchange",route);
addEventListener("scroll",()=>document.body.classList.toggle("scrolled",scrollY>8),{passive:true});
$("#q").oninput=debounce(()=>{q=$("#q").value.toLowerCase().trim();if(curRoute!=="home")location.hash="#/";renderGrid()},120);
$("#countryFilter").onchange=e=>{ctry=e.target.value;renderGrid()};
$("#authBtn").onclick=()=>session?sb.auth.signOut():sb?openAuth():toast("Add your Supabase keys in public/config.js");
$("#rulesBtn").onclick=()=>$("#rulesDlg").showModal();
document.addEventListener("click",async e=>{
 const d=e.target;if(d.tagName==="DIALOG"){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();return}
 const pa=e.target.closest('a[href^="/p/"]');if(pa&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();return void(location.hash="#/"+pa.getAttribute("href").slice(1))}
 const t=e.target.closest("button")||e.target,ds=t.dataset;
 try{
 if(ds.c){cat=ds.c;sub="All";return renderGrid()}
 if(ds.s){sub=ds.s;return renderGrid()}
 if(ds.add){const p=products.find(x=>x.id==ds.add);if(isMine(p))return toast("This is your own listing.");return sizeOpts(p).length>1?(location.hash="#/p/"+p.id):addToCart(p)}
 if(ds.addd){const p=products.find(x=>x.id==ds.addd),o=$("#dOpt");if(o&&!o.value)return toast("Please choose a size");return addToCart(p,o?.value||"")}
 if(ds.g){return $("#gMain").src=photoUrl(ds.g)}
 if(ds.scroll){return document.getElementById(ds.scroll)?.scrollIntoView({behavior:"smooth",block:"start"})}
 if(ds.share){return share(products.find(x=>x.id==ds.share))}
 if(ds.msgp){const p=products.find(x=>x.id==ds.msgp);if(!p.seller_id)return toast("This seller can't be messaged yet.");pre={text:`Hi! I'm interested in "${p.title}".`,lid:p.id,title:p.title};return location.hash="#/messages/to:"+p.seller_id}
 if(ds.openmsg!==undefined){$("#payDlg").close();return location.hash=ds.openmsg?"#/messages/to:"+ds.openmsg:"#/messages"}
 if(ds.q){const i=cart.find(x=>x.key===ds.k);if(i){i.qty=Math.max(0,Math.min(20,i.qty+ +ds.q));renderCart()}return}
 if(ds.rm){cart=cart.filter(i=>i.key!==ds.rm);return renderCart()}
 if(ds.rmpic){pics.splice(+ds.rmpic,1);return drawPics()}
 if(ds.del){if(!confirm("Delete this listing?"))return;await api("products?id="+ds.del,{method:"DELETE"});toast("Listing deleted");await load(true);return curRoute==="shop"?renderShop("listings"):renderAdmin("listings")}
 if(ds.pst){const [id,st]=ds.pst.split(":");await api("products",{method:"PATCH",headers:J,body:JSON.stringify({id:+id,status:st})});toast(st==="sold"?"Marked as sold":st==="hidden"?"Hidden from shoppers":"Your listing is live");load(true);return renderShop("listings")}
 if(ds.edit){return openEdit(MINE.find(x=>x.id==ds.edit))}
 if(ds.susp){const [u,v]=ds.susp.split(":");await api("seller",{method:"PATCH",headers:J,body:JSON.stringify({user_id:u,suspended:v==="1"})});toast("Shop updated");load(true);return renderAdmin("sellers")}
 if(ds.delrv){if(!confirm("Delete this review?"))return;await api("reviews?id="+ds.delrv,{method:"DELETE"});toast("Review deleted");return loadReviews(+curArg)}
 if(ds.ost){await api("orders",{method:"PATCH",headers:J,body:JSON.stringify({id:+ds.oid,status:ds.ost})});toast("Order updated");return curRoute==="shop"?renderShop("sales"):renderAdmin("orders")}
 if(ds.pay){const o=MY.find(x=>x.id==ds.pay);return showPay(o,o.pay)}
 if(ds.rate){const [oid,pid,...rest]=ds.rate.split(":");return openReview(+oid,+pid,rest.join(":"))}
 if(ds.star){if(ds.rk==="fb"){FB=+ds.star;return drawFb()}RV[ds.rk]=+ds.star;return drawPicks()}
 if(ds.rec!==undefined){RV.rec=ds.rec==="1";return drawPicks()}
 if(ds.fb!==undefined)return openFb();
 if(ds.install!==undefined){deferred?.prompt();deferred=null;return}
 if(ds.signout!==undefined){await sb.auth.signOut();return location.hash="#/"}
 if(t.id==="checkout"){if(!cart.length)return;if(!session){want="#/cart";return openAuth()}
  const err=$("#coErr"),old=t.textContent;err.textContent="";t.disabled=true;t.textContent="Placing order…";
  try{const r=await api("orders",{method:"POST",headers:J,body:JSON.stringify({items:cart.map(i=>({id:i.id,qty:i.qty,option:i.option})),delivery:DEL})});
   cart=[];renderCart();location.hash="#/orders";if(r.orders.length>1)toast(r.orders.length+" orders created, one for each seller");
   const o=r.orders[0];showPay({id:o.id,seller_id:o.seller_id,total_cents:o.total_cents,currency:o.currency},o.pay)}
  catch(x){err.textContent=x.message;toast(x.message)}finally{t.disabled=false;t.textContent=old}return}
 if(t.id==="pSend"){const err=$("#payErr");err.textContent="";t.disabled=true;
  try{const f=$("#pProof").files[0];if(f){const fd=new FormData();fd.append("order_id",ds.oid);fd.append("file",await shrink(f,1200,.8),"receipt.jpg");await api("proof",{method:"POST",body:fd})}
   await api("orders",{method:"PATCH",headers:J,body:JSON.stringify({id:+ds.oid,pay_method:$("#pMethod").value,pay_ref:$("#pRef").value})});$("#payDlg").close();toast("Thanks! The seller will confirm your payment soon.");if(curRoute==="orders")renderOrders()}
  catch(x){err.textContent=x.message}finally{t.disabled=false}return}
 if(t.id==="rvSend"){const err=$("#rvErr");err.textContent="";try{await api("reviews",{method:"POST",headers:J,body:JSON.stringify({order_id:RV.oid,product_id:RV.pid,rating:RV.r,quality:RV.q||null,communication:RV.c||null,delivery:RV.d||null,recommend:RV.rec,comment:$("#rvText").value})});$("#reviewDlg").close();toast("Thank you for your review!");renderOrders();load(true)}catch(x){err.textContent=x.message}return}
 if(t.id==="fbSend"){const err=$("#fbErr");err.textContent="";try{await api("feedback",{method:"POST",headers:J,body:JSON.stringify({rating:FB||null,message:$("#fbText").value,email:$("#fbEmail").value})});$("#fbDlg").close();toast("Thank you for your feedback!")}catch(x){err.textContent=x.message}return}
 if(t.id==="spSave")return saveShop();
 if(t.id==="edSave")return saveEdit();
 if(t.id==="sSave")return saveListing();
 if(t.id==="mSend")return sendMsg();
 if(ds.close!==undefined)return t.closest("dialog").close();
 }catch(err){toast(err.message)}
});
document.addEventListener("keydown",e=>{if(e.target.id==="mText"&&e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMsg()}});
document.addEventListener("input",e=>{if(e.target.id==="dNote")DEL.note=e.target.value;if(e.target.id==="dMethod")DEL.method=e.target.value;if(e.target.id==="mText"){e.target.style.height="auto";e.target.style.height=Math.min(120,e.target.scrollHeight)+"px"}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden){pollUnread();if(curRoute==="messages"&&$("#mList"))pull(false).catch(()=>{})}});
async function share(p){const url=location.origin+"/p/"+p.id;try{if(navigator.share)await navigator.share({title:p.title,url});else{await navigator.clipboard.writeText(url);toast("Link copied")}}catch{}}
addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;if(curRoute==="account")renderAccount()});
if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
setInterval(()=>{if(!document.hidden)pollUnread()},45000);
setTimeout(()=>{if(!authReady){authReady=true;route()}},4000);
{const m=location.pathname.match(/^\/p\/(\d+)\/?$/);if(m)history.replaceState(null,"","/#/p/"+m[1])}
renderCart();renderGrid();load();initAuth();route();
