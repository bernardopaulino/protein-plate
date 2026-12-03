// The back office CSS is imported as text ("Text" rule in admin/wrangler.jsonc)
declare module "*.css" {
  const content: string;
  export default content;
}
