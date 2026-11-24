import type { SVGProps } from "react";
export type OzmaVariant = "horizontal" | "vertical" | "brandmark" | "wordmark";
export type OzmaTheme = "auto" | "light" | "dark" | "inverse" | "mineral" | "mono-white" | "mono-black" | "monochrome";
export type OzmaLogoProps = Omit<SVGProps<SVGSVGElement>, "width" | "height"> & { variant?: OzmaVariant; theme?: OzmaTheme; size?: number | string };
const colors: Record<OzmaTheme, [string,string]> = {auto:["var(--ozma-brandmark, var(--primary, #315B40))","var(--ozma-wordmark, var(--foreground, #142019))"],light:["#315B40","#142019"],dark:["#C5F36B","#E9F2E9"],inverse:["#101512","#101512"],mineral:["#C5F36B","#F5F7F2"],"mono-white":["#FFFFFF","#FFFFFF"],"mono-black":["#000000","#000000"],monochrome:["currentColor","currentColor"]};
export function OzmaLogo({variant="horizontal", theme="auto", size=120, ...props}: OzmaLogoProps) {
 const [brand,word] = colors[theme];
 const symbol = (<g fill="none" stroke={brand} strokeWidth="7" strokeLinecap="round"><circle cx="32" cy="32" r="25" strokeDasharray="127 30" transform="rotate(-45 32 32)"/><path d="M14 24 H48 L16 40 H48" transform="rotate(-35 32 32)"/></g>);
 const lettering = (<g fill="none" stroke={word} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"><circle cx="24" cy="27" r="17"/><path d="M51 10 H82 L51 44 H83"/><path d="M96 44 V10 M96 23 C96 5 122 5 122 23 V44 M122 23 C122 5 148 5 148 23 V44"/><circle cx="177" cy="27" r="17"/><path d="M194 10 V44"/></g>);
 const views = { horizontal:[270,64], vertical:[202,138], brandmark:[64,64], wordmark:[202,54] } as const;
 const [w,h] = views[variant];
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} width={size} height={typeof size === "number" ? size*h/w : "auto"} role="img" aria-label="Ozma" {...props}>
 {variant === "brandmark" ? symbol : variant === "wordmark" ? lettering : variant === "horizontal" ? <>{symbol}<g transform="translate(72 5) scale(.96)">{lettering}</g></> : <><g transform="translate(69 4)">{symbol}</g><g transform="translate(0 78)">{lettering}</g></>}
 </svg>;
}
