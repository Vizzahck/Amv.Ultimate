/* AMV CMS v1 — overrides estáticos e seguros para as páginas públicas. */
(() => {
  "use strict";
  const PAGE = location.pathname.endsWith("/") ? "index.html" : location.pathname.split("/").pop();
  const SAFE_TAGS = new Set(["B","STRONG","EM","I","BR","SPAN","U","MARK","SMALL"]);
  const ALLOWED_ROOT = /^(?:main#conteudo|main\.privacy-main|footer)(?:\s*>|$)/;
  const VALID_IMAGE = /^(?:assets\/[\w./-]+\.(?:png|jpe?g|webp|gif|avif)|https:\/\/[^\s"'<>]+)$/i;
  function sanitizeHTML(html, doc=document) {
    const shell=doc.createElement("div");
    const template=doc.createElement("template");
    template.innerHTML=String(html||"");
    function clean(node, destination){
      if(node.nodeType===3){destination.append(doc.createTextNode(node.nodeValue));return;}
      if(node.nodeType!==1)return;
      if(!SAFE_TAGS.has(node.tagName)){
        for(const child of Array.from(node.childNodes))clean(child,destination);
        return;
      }
      const el=doc.createElement(node.tagName.toLowerCase());
      if(node.tagName==="SPAN" && node.className==="text-brand-orange")el.className="text-brand-orange";
      for(const child of Array.from(node.childNodes))clean(child,el);
      destination.append(el);
    }
    for(const node of Array.from(template.content.childNodes))clean(node,shell);
    return shell.innerHTML.slice(0,6000);
  }
  function safeImage(src) {return typeof src==="string"&&VALID_IMAGE.test(src);}
  function pageKey(doc=document){
    try {const p=new URL(doc.URL).pathname;return p.endsWith("/")?"index.html":p.split("/").pop();}
    catch(_){return PAGE;}
  }
  function pathFor(el){
    const parts=[];let node=el;
    while(node && node.nodeType===1){
      if(node.id==="conteudo"&&node.tagName==="MAIN"){parts.unshift("main#conteudo");break;}
      if(node.tagName==="MAIN"&&node.classList.contains("privacy-main")){parts.unshift("main.privacy-main");break;}
      if(node.tagName==="FOOTER"&&!node.closest("main")){parts.unshift("footer");break;}
      const parent=node.parentElement;
      if(!parent)return null;
      const siblings=Array.from(parent.children).filter(other=>other.tagName===node.tagName);
      parts.unshift(node.tagName.toLowerCase()+":nth-of-type("+(siblings.indexOf(node)+1)+")");
      node=parent;
    }
    const path=parts.join(" > ");
    return ALLOWED_ROOT.test(path)?path:null;
  }
  function applyToDocument(doc,data,key=pageKey(doc)){
    const entries=data&&data.pages&&data.pages[key];
    if(!entries||typeof entries!=="object")return 0;
    let count=0;
    for(const [selector,entry] of Object.entries(entries)){
      if(!ALLOWED_ROOT.test(selector)||selector.length>550||!entry||!["html","image"].includes(entry.type))continue;
      let node;try{node=doc.querySelector(selector);}catch(_){continue;}
      if(!node)continue;
      if(entry.type==="html"&&typeof entry.value==="string"&&!node.matches("script,style,form,button,input,textarea,select")){
        node.innerHTML=sanitizeHTML(entry.value,doc);count++;
      }
      if(entry.type==="image"&&node.tagName==="IMG"&&safeImage(entry.value)){
        node.src=entry.value;
        if(typeof entry.alt==="string")node.alt=entry.alt.slice(0,180);
        count++;
      }
    }
    return count;
  }
  function renderAttachments(doc,data,key=pageKey(doc),previewFor){
    const main=doc.querySelector("main#conteudo,main.privacy-main");
    if(!main)return;
    main.querySelector("[data-amv-page-attachments]")?.remove();
    const items=data?.attachments?.[key];
    if(!Array.isArray(items)||!items.length)return;
    const section=doc.createElement("section");section.dataset.amvPageAttachments="1";section.className="amv-page-attachments";
    const heading=doc.createElement("h2");heading.textContent="Arquivos e mídias";section.append(heading);
    const grid=doc.createElement("div");grid.className="amv-page-files-grid";section.append(grid);
    const add=(parent,tag,text)=>{const node=doc.createElement(tag);node.textContent=text||"";parent.append(node);return node;};
    for(const item of items.slice(0,50)){
      if(!item||typeof item!=="object")continue;
      const ext=String(item.extension||"").toLowerCase();
      if(!/^(jpe?g|png|webp|gif|mp4|webm|pdf|docx|xlsx|pptx|txt|zip)$/.test(ext))continue;
      const blob=typeof previewFor==="function"?previewFor(item):"";
      const validPath=typeof item.path==="string"&&/^assets\/uploads\/[a-z0-9-]+\.(jpe?g|png|webp|gif|mp4|webm|pdf|docx|xlsx|pptx|txt|zip)$/i.test(item.path)&&item.path.toLowerCase().endsWith("."+ext);
      const src=typeof blob==="string"&&blob.startsWith("blob:")?blob:validPath?item.path:"";
      if(!src)continue;
      const card=doc.createElement("article");card.className="amv-page-file-card";
      const title=String(item.title||item.filename||"Arquivo").slice(0,130);
      if(/^(jpe?g|png|webp|gif)$/.test(ext)){const image=doc.createElement("img");image.src=src;image.alt=title;image.loading="lazy";card.append(image);}
      else if(/^(mp4|webm)$/.test(ext)){const video=doc.createElement("video");video.src=src;video.controls=true;video.playsInline=true;video.preload="metadata";video.setAttribute("aria-label",title);card.append(video);}
      const body=doc.createElement("div");body.className="amv-page-file-body";card.append(body);add(body,"h3",title);
      if(item.description)add(body,"p",String(item.description).slice(0,400));
      const a=add(body,"a","Baixar arquivo · "+ext.toUpperCase());a.href=src;a.download=String(item.filename||("arquivo."+ext)).slice(0,200);a.className="v2-button";grid.append(card);
    }
    if(!grid.children.length)return;
    if(!doc.getElementById("amv-page-files-style")){const style=doc.createElement("style");style.id="amv-page-files-style";style.textContent=".amv-page-attachments{width:min(100% - 2rem,1100px);margin:3rem auto;padding:1rem 0}.amv-page-attachments>h2{font-size:clamp(1.5rem,3vw,2.2rem);font-weight:800;margin-bottom:1.25rem}.amv-page-files-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:1rem;align-items:start}.amv-page-file-card{border:1px solid rgba(128,128,128,.3);border-radius:16px;overflow:hidden;background:rgba(128,128,128,.05);min-width:0}.amv-page-file-card>img,.amv-page-file-card>video{display:block;width:100%;height:auto;max-height:520px;object-fit:contain}.amv-page-file-body{padding:1rem;overflow-wrap:anywhere}.amv-page-file-body h3{font-weight:750;font-size:1.05rem}.amv-page-file-body p{white-space:pre-line;margin:.5rem 0}.amv-page-file-body a{margin-top:.8rem;white-space:normal;max-width:100%}";doc.head.append(style);}
    main.append(section);
  }
  window.AMVCMS={sanitizeHTML,safeImage,pageKey,pathFor,applyToDocument,renderAttachments};
  if(document.documentElement.hasAttribute("data-amv-cms-admin")||new URLSearchParams(location.search).has("cmsPreview"))return;
  if(!document.querySelector("main#conteudo,main.privacy-main"))return;
  fetch("assets/content-overrides.json",{cache:"no-store"}).then(r=>r.ok?r.json():null)
    .then(data=>{if(data){applyToDocument(document,data,PAGE);renderAttachments(document,data,PAGE);}})
    .catch(()=>{});
})();
