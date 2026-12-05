(function(){
  if(!document.fonts || !document.fonts.load)return;
  function update(){
    var loaded=false;
    try{
      document.fonts.forEach(function(face){
        if(String(face.family).replace(/["']/g,'').trim()==='Material Symbols Rounded' && face.status==='loaded')loaded=true;
      });
    }catch(error){return;}
    if(loaded)document.documentElement.classList.add('material-symbols-ready');
  }
  document.fonts.load('24px "Material Symbols Rounded"','arrow_forward').then(update,function(){});
  document.fonts.ready.then(update,function(){});
})();