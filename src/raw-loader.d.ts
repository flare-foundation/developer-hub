declare module "!!raw-loader!*" {
  const content: string;
  export default content;
}

declare module "*.txt" {
  const content: string;
  export default content;
}
