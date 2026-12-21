/** Ligações públicas da equipa (iguais ao site antigo). */
export const SOCIAL = {
  instagram: "https://instagram.com/portospaceteam",
  facebook: "https://www.facebook.com/portospaceteam",
  linkedin: "https://www.linkedin.com/company/porto-space-team",
  maps: "https://www.google.com/maps/place/Porto+Space+Team/@41.1781163,-8.5945483,15z/data=!4m6!3m5!1s0xd24657d6bcac819:0x58ab6feb15e61d9b!8m2!3d41.1781163!4d-8.5945483!16s%2Fg%2F11tfjwlz4z?entry=ttu",
} as const;

export const DEFAULT_CONTACT_EMAIL = "geral@portospaceteam.pt";

export const SOCIAL_LINKS = [
  { key: "instagram", label: "Instagram", href: SOCIAL.instagram },
  { key: "facebook", label: "Facebook", href: SOCIAL.facebook },
  { key: "linkedin", label: "LinkedIn", href: SOCIAL.linkedin },
] as const;
