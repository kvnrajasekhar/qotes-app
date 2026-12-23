const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { spacing } = require('../src/shared/tokens/designTokens');
const failures = [];
function scan(dir) {
 for (const item of fs.readdirSync(dir, { withFileTypes:true })) {
  const file=path.join(dir,item.name);
  if(item.isDirectory()) { if(item.name!=='__tests__')scan(file); continue; }
  if(!/\.tsx?$/.test(file))continue;
  const source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
  const fail=(node,message)=>failures.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line+1} ${message}`);
  function visit(node) {
   if(ts.isJsxAttribute(node)&&['className','contentContainerClassName'].includes(node.name.getText(source))) {
    function strings(child) {
     if(ts.isStringLiteral(child)||ts.isNoSubstitutionTemplateLiteral(child)||ts.isTemplateHead(child)||ts.isTemplateMiddle(child)||ts.isTemplateTail(child))
      for(const token of child.text.split(/\s+/)) {
       const match=token.match(/(?:^|:)-?(?:[pm][trblxy]?|gap(?:-[xy])?|space-[xy])-(.+)$/);
       if(match&&!Object.hasOwn(spacing,match[1])&&!['auto','px'].includes(match[1]))fail(child,`Noncanonical spacing: ${token}`);
      }
     ts.forEachChild(child,strings);
    } strings(node.initializer);
   }
   if(ts.isPropertyAssignment(node)&&/^(padding|margin|gap|rowGap|columnGap)/.test(node.name.getText(source))&&ts.isNumericLiteral(node.initializer)&&![0,4,8,12,16,24,32,48].includes(+node.initializer.text))fail(node,'Noncanonical inline spacing');
   // The auth screen also renders the bundled brand logo requested for sign-in.
   if(ts.isImportDeclaration(node)&&node.importClause&&node.moduleSpecifier.text==='react-native'&&!file.endsWith('MonogramAvatar.tsx')&&file!==path.resolve(__dirname,'../src/features/auth/components/AuthScreen.tsx')) {
    const bindings=node.importClause.namedBindings;
    if(bindings&&ts.isNamedImports(bindings)&&bindings.elements.some(e=>(e.propertyName??e.name).text==='Image'))fail(node,'Images belong in MonogramAvatar or the auth brand logo only');
   }
   if(ts.isImportDeclaration(node)&&node.moduleSpecifier.text==='expo-image')fail(node,'Quote/media images are not supported');
   ts.forEachChild(node,visit);
  } visit(source);
 }
}
for(const dir of ['src','app'])scan(path.resolve(__dirname,'..',dir));
if(failures.length){process.stderr.write(failures.join('\n')+'\n');process.exitCode=1;}else console.log('UI spacing and image guardrails passed.');
