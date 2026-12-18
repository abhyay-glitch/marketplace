const CATS=["Food","Crafts","Home","Fashion","Services"],C=window.COUNTRIES;
const D=(id,title,p,category,description,city="Iloilo City")=>({id,title,price_cents:p,category,description,country:"PH",city,currency:"PHP"});
const DEMO=[D(1,"Handwoven buri basket",45000,"Crafts","Sturdy market basket, woven in Iloilo."),D(2,"Dried mango, 500g",32000,"Food","No added sugar. Packed weekly.","Cebu City"),D(3,"Hablon throw pillow",68000,"Home","Traditional Panay weave, 18-inch cover."),D(4,"Beaded tote bag",89000,"Fashion","Lined, with inner zip pocket.","Manila"),D(5,"Logo design (1 concept)",250000,"Services","Delivered in 3 days as PNG and SVG."),D(6,"Calamansi marmalade",21000,"Food","Small batch, 250ml jar.")];
const $=s=>document.querySelector(s);
const FM={},fm=cur=>FM[cur]||(FM[cur]=new Intl.NumberFormat(undefined,{style:"currency",currency:cur}));
const money=(c,cur="PHP")=>{const f=fm(cur);return f.format(c/10**f.resolvedOptions().maximumFractionDigits)};
const DN=(()=>{try{return new Intl.DisplayNames(undefined,{type:"region"})}catch{return null}})();
const cname=c=>{try{return DN.of(c)}catch{return c}};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let products=[],cat="All",ctry="All",cart=JSON.parse(localStorage.getItem("cart")||"[]"),sb=null,session=null;
const names=Object.keys(C).sort((a,b)=>cname(a).localeCompare(cname(b)));
$("#countryFilter").innerHTML='<option value="All">All countries</option>'+names.map(c=>`<option value="${c}">${esc(cname(c))}</option>`).join("");
$("#sCountry").innerHTML=names.map(c=>`<option value="${c}">${esc(cname(c))}</option>`).join("");$("#sCountry").value="PH";
const toast=m=>{const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)};
const token=async()=>session?.access_token;
async function api(path,opts={}){const t=await token();
 const r=await fetch("/api/"+path,{...opts,headers:{...(opts.headers||{}),...(t?{Authorization:"Bearer "+t}:{})}});
 if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||"Request failed");return r.json()}
async function load(){try{products=await api("products")}catch{products=DEMO}render()}
function render(){
 $("#cats").innerHTML=["All",...CATS].map(c=>`<button aria-pressed="${c===cat}" data-c="${c}">${c}</button>`).join("");
 const q=$("#q").value.toLowerCase();
 const list=products.filter(p=>(cat==="All"||p.category===cat)&&(ctry==="All"||p.country===ctry)&&(p.title+p.description).toLowerCase().includes(q));
 $("#empty").hidden=list.length>0;
 $("#grid").innerHTML=list.map(p=>`<article class="card"><div class="thumb" ${p.image_key?`style="background-image:url(${photoUrl(p.image_key)})"`:""}>${p.image_key?"":esc(p.category)}</div>
  <div class="body"><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><span class="where">${esc(p.city)}, ${esc(cname(p.country))}</span><span class="price">${money(p.price_cents,p.currency)}</span>
  <button data-add="${p.id}">Add to cart</button></div></article>`).join("");
 $("#cartCount").textContent=cart.reduce((n,i)=>n+i.qty,0);
}
function renderCart(){const cur=cart[0]?.currency||"PHP";
 $("#cartItems").innerHTML=cart.length?cart.map(i=>`<div class="line"><span>${esc(i.title)} × ${i.qty}</span><span>${money(i.price_cents*i.qty,i.currency)} <button data-rm="${i.id}">Remove</button></span></div>`).join(""):"<p>Your cart is empty. Add a listing to get started.</p>";
 $("#cartTotal").textContent=money(cart.reduce((s,i)=>s+i.price_cents*i.qty,0),cur);
 localStorage.setItem("cart",JSON.stringify(cart));render();
}
const ADDR={PH:[["line1","House no. and street"],["barangay","Barangay"],["city","City or municipality"],["province","Province"],["zip","ZIP code"]],
 _:[["line1","Address line"],["city","City"],["region","State or region"],["zip","Postal code"]]};
function addrFields(){const c=$("#sCountry").value;$("#sCur").textContent=C[c];
 $("#addrFields").innerHTML=(ADDR[c]||ADDR._).map(([k,l])=>`<label>${l}<input data-a="${k}" maxlength="80"></label>`).join("")}
$("#sCountry").onchange=addrFields;addrFields();
document.addEventListener("click",async e=>{const t=e.target;
 if(t.dataset.c){cat=t.dataset.c;render()}
 if(t.dataset.add){const p=products.find(x=>x.id==t.dataset.add),cur=p.currency||"PHP";
  if(cart.length&&cart[0].currency!==cur)return toast("Your cart holds one currency at a time. Check out first, then add this item.");
  const i=cart.find(x=>x.id==p.id);i?i.qty++:cart.push({id:p.id,title:p.title,price_cents:p.price_cents,currency:cur,qty:1});renderCart();toast("Added to cart")}
 if(t.dataset.rm){cart=cart.filter(i=>i.id!=t.dataset.rm);renderCart()}
 if(t.dataset.del&&confirm("Delete this listing?")){try{await api("products?id="+t.dataset.del,{method:"DELETE"});toast("Listing deleted");await load();openAdmin()}catch(err){toast(err.message)}}
 if(t.dataset.close)t.closest("dialog").close();
});
$("#q").oninput=render;$("#countryFilter").onchange=e=>{ctry=e.target.value;render()};
$("#cartBtn").onclick=()=>{renderCart();$("#cartDlg").showModal()};
$("#sCat").innerHTML=CATS.map(c=>`<option>${c}</option>`).join("");
$("#sellBtn").onclick=()=>{if(!session){toast("Sign in first");return openAuth()}$("#sellDlg").showModal()};
$("#authBtn").onclick=()=>session?sb.auth.signOut():sb?openAuth():toast("Add your Supabase keys in public/config.js");
$("#sSave").onclick=async()=>{try{
 let image_key=null;const f=$("#sImg").files[0];
 if(f&&window.PLAZA?.photos){const fd=new FormData();fd.append("file",await shrink(f),"photo.jpg");image_key=(await api("upload",{method:"POST",body:fd})).key}
 const address={};document.querySelectorAll("[data-a]").forEach(i=>address[i.dataset.a]=i.value.trim());
 await api("products",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:$("#sTitle").value,price:+$("#sPrice").value,category:$("#sCat").value,description:$("#sDesc").value,image_key,country:$("#sCountry").value,address})});
 $("#sellDlg").close();toast("Listing published");load()}catch(err){toast(err.message)}};
$("#checkout").onclick=async()=>{
 if(!cart.length)return toast("Your cart is empty");
 if(!session){toast("Sign in to place your order");return openAuth()}
 try{await api("orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:cart})});cart=[];renderCart();$("#cartDlg").close();toast("Order placed. Check your email.")}catch(err){toast(err.message)}};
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
async function setSession(s){session=s;const uid=s?.user?.id||null;$("#authBtn").textContent=s?"Sign out":"Sign in";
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
async function openAdmin(){try{const o=await api("orders");
 $("#adminBody").innerHTML="<h3>Listings</h3>"+(products.map(p=>`<div class="line"><span>${esc(p.title)} (${money(p.price_cents,p.currency)})<br><small>${esc(p.city)}, ${esc(cname(p.country))}${p.address?" · "+esc(Object.values(p.address).join(", ")):""}</small></span><button data-del="${p.id}">Delete</button></div>`).join("")||"<p>No listings yet.</p>")
  +"<h3>Orders</h3>"+(o.length?o.map(r=>`<div class="line"><span>${esc(r.email||"No email")}<br><small>${(r.items||[]).map(i=>esc(i.title)+" × "+i.qty).join(", ")}</small></span><strong>${money(r.total_cents,r.currency)}</strong></div>`).join(""):"<p>No orders yet.</p>");
 if(!$("#adminDlg").open)$("#adminDlg").showModal()}catch(err){toast(err.message)}}
$("#adminBtn").onclick=openAdmin;
function shrink(file){return new Promise(res=>{const img=new Image();img.onload=()=>{const s=Math.min(1,800/Math.max(img.width,img.height)),c=document.createElement("canvas");
 c.width=img.width*s;c.height=img.height*s;c.getContext("2d").drawImage(img,0,0,c.width,c.height);c.toBlob(b=>res(b||file),"image/jpeg",.75)};img.onerror=()=>res(file);img.src=URL.createObjectURL(file)})}
if(!window.PLAZA?.photos)$("#sImg").closest("label").style.display="none";
$("#rulesBtn").onclick=()=>$("#rulesDlg").showModal();
$("#rulesLink").onclick=()=>$("#rulesDlg").showModal();
load();initAuth();
