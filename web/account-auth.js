const logout=document.createElement('button');
logout.textContent='Log out';logout.className='account-logout';
logout.style.cssText='position:fixed;bottom:12px;right:16px;z-index:40;padding:8px 14px;border:1px solid #dedbe8;border-radius:10px;background:white;color:#514b65;cursor:pointer';
logout.onclick=async()=>{logout.disabled=true;try{const response=await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'}});if(!response.ok)throw Error();location.assign('/')}catch{logout.disabled=false;logout.textContent='Retry logout'}};
document.body.append(logout);
