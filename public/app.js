const CATS=["Food","Crafts","Home","Fashion","Services"];
const DEMO=[
 {id:1,title:"Handwoven buri basket",price_cents:45000,category:"Crafts",description:"Sturdy market basket, woven in Iloilo."},
 {id:2,title:"Dried mango, 500g",price_cents:32000,category:"Food",description:"No added sugar. Packed weekly."},
 {id:3,title:"Hablon throw pillow",price_cents:68000,category:"Home",description:"Traditional Panay weave, 18-inch cover."},
 {id:4,title:"Beaded tote bag",price_cents:89000,category:"Fashion",description:"Lined, with inner zip pocket."},
 {id:5,title:"Logo design (1 concept)",price_cents:250000,category:"Services",description:"Delivered in 3 days as PNG and SVG."},
 {id:6,title:"Calamansi marmalade",price_cents:21000,category:"Food",description:"Small batch, 250ml jar."}];
const $=s=>document.querySelector(s), peso=c=>"₱"+(c/100).toLocaleString("en-PH");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let products=[],cat="All",cart=JSON.parse(localStorage.getItem("cart")||"[]"),clerk=null;
const toast=m=>{const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400)};
const token=async()=>clerk?.session?.getToken();
async function api(path,opts={}){const t=await token();
 const r=await fetch("/api/"+path,{...opts,headers:{...(opts.headers||{}),...(t?{Authorization:"Bearer "+t}:{})}});
 if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||"Request failed");return r.json()}
async function load(){try{products=await api("products")}catch{products=DEMO}render()}
function render(){
 $("#cats").innerHTML=["All",...CATS].map(c=>`<button aria-pressed="${c===cat}" data-c="${c}">${c}</button>`).join("");
 const q=$("#q").value.toLowerCase();
 const list=products.filter(p=>(cat==="All"||p.category===cat)&&(p.title+p.description).toLowerCase().includes(q));
 $("#empty").hidden=list.length>0;
 $("#grid").innerHTML=list.map(p=>`<article class="card"><div class="thumb" ${p.image_key?`style="background-image:url(/api/img/${encodeURIComponent(p.image_key)})"`:""}>${p.image_key?"":esc(p.category)}</div>
  <div class="body"><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><span class="price">${peso(p.price_cents)}</span>
  <button data-add="${p.id}">Add to cart</button></div></article>`).join("");
 $("#cartCount").textContent=cart.reduce((n,i)=>n+i.qty,0);
}
function renderCart(){
 $("#cartItems").innerHTML=cart.length?cart.map(i=>`<div class="line"><span>${esc(i.title)} × ${i.qty}</span><span>${peso(i.price_cents*i.qty)} <button data-rm="${i.id}">Remove</button></span></div>`).join(""):"<p>Your cart is empty. Add a listing to get started.</p>";
 $("#cartTotal").textContent=peso(cart.reduce((s,i)=>s+i.price_cents*i.qty,0));
 localStorage.setItem("cart",JSON.stringify(cart));render();
}
document.addEventListener("click",async e=>{const t=e.target;
 if(t.dataset.c){cat=t.dataset.c;render()}
 if(t.dataset.add){const p=products.find(x=>x.id==t.dataset.add),i=cart.find(x=>x.id==p.id);i?i.qty++:cart.push({id:p.id,title:p.title,price_cents:p.price_cents,qty:1});renderCart();toast("Added to cart")}
 if(t.dataset.rm){cart=cart.filter(i=>i.id!=t.dataset.rm);renderCart()}
 if(t.dataset.del&&confirm("Delete this listing?")){try{await api("products?id="+t.dataset.del,{method:"DELETE"});toast("Listing deleted");await load();openAdmin()}catch(err){toast(err.message)}}
 if(t.dataset.close)t.closest("dialog").close();
});
$("#q").oninput=render;
$("#cartBtn").onclick=()=>{renderCart();$("#cartDlg").showModal()};
$("#sCat").innerHTML=CATS.map(c=>`<option>${c}</option>`).join("");
$("#sellBtn").onclick=()=>{if(!clerk?.user){toast("Sign in to post a listing");return clerk?.openSignIn()}$("#sellDlg").showModal()};
$("#authBtn").onclick=()=>clerk?.user?clerk.signOut().then(()=>location.reload()):clerk?clerk.openSignIn():toast("Add your Clerk key in public/config.js");
$("#sSave").onclick=async()=>{try{
 let image_key=null;const f=$("#sImg").files[0];
 if(f){const fd=new FormData();fd.append("file",await shrink(f),"photo.jpg");image_key=(await api("upload",{method:"POST",body:fd})).key}
 await api("products",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:$("#sTitle").value,price:+$("#sPrice").value,category:$("#sCat").value,description:$("#sDesc").value,image_key})});
 $("#sellDlg").close();toast("Listing published");load()}catch(err){toast(err.message)}};
$("#checkout").onclick=async()=>{
 if(!cart.length)return toast("Your cart is empty");
 if(!clerk?.user){toast("Sign in to place your order");return clerk?.openSignIn()}
 try{await api("orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:cart})});cart=[];renderCart();$("#cartDlg").close();toast("Order placed. Check your email.")}catch(err){toast(err.message)}};
function initClerk(){const k=window.PLAZA?.clerkKey;if(!k)return;
 const host=atob(k.split("_")[2]).slice(0,-1),s=document.createElement("script");
 s.async=true;s.crossOrigin="anonymous";s.dataset.clerkPublishableKey=k;
 s.src=`https://${host}/npm/@clerk/clerk-js@5/dist/clerk.browser.js`;
 s.onload=async()=>{await window.Clerk.load();clerk=window.Clerk;$("#authBtn").textContent=clerk.user?"Sign out":"Sign in";load();
  if(clerk.user)try{if((await api("me")).admin)$("#adminBtn").hidden=false}catch{}};
 document.head.appendChild(s)}
load();initClerk();

async function openAdmin(){try{const o=await api("orders");
 $("#adminBody").innerHTML="<h3>Listings</h3>"+(products.map(p=>`<div class="line"><span>${esc(p.title)} (${peso(p.price_cents)})</span><button data-del="${p.id}">Delete</button></div>`).join("")||"<p>No listings yet.</p>")
  +"<h3>Orders</h3>"+(o.length?o.map(r=>`<div class="line"><span>${esc(r.email||"No email")}<br><small>${(r.items||[]).map(i=>esc(i.title)+" × "+i.qty).join(", ")}</small></span><strong>${peso(r.total_cents)}</strong></div>`).join(""):"<p>No orders yet.</p>");
 if(!$("#adminDlg").open)$("#adminDlg").showModal()}catch(err){toast(err.message)}}
$("#adminBtn").onclick=openAdmin;

function shrink(file){return new Promise(res=>{const img=new Image();img.onload=()=>{const s=Math.min(1,1000/Math.max(img.width,img.height)),c=document.createElement("canvas");
 c.width=img.width*s;c.height=img.height*s;c.getContext("2d").drawImage(img,0,0,c.width,c.height);c.toBlob(b=>res(b||file),"image/jpeg",.82)};img.onerror=()=>res(file);img.src=URL.createObjectURL(file)})}
$("#rulesBtn").onclick=()=>$("#rulesDlg").showModal();
