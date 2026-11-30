// O CSS do backoffice importa-se como texto (regra "Text" em admin/wrangler.jsonc)
declare module "*.css" {
  const content: string;
  export default content;
}
