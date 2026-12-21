import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { ReactElement } from "react";

export type NoticeProps = {
  locale?: "pt" | "en";
  preview: string;
  title: string;
  paragraphs: string[];
  details?: [label: string, value: string][];
  cta?: { label: string; url: string };
  footnote?: string;
};

const RED = "#8c2d19";
const font =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/**
 * Layout único para todos os emails. Sem imagens externas (melhora a
 * entregabilidade), texto simples gerado em paralelo.
 */
export function Notice({ locale = "pt", preview, title, paragraphs, details, cta, footnote }: NoticeProps): ReactElement {
  return (
    <Html lang={locale}>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: "#f5f5f4", margin: 0, padding: "32px 12px", fontFamily: font }}>
        <Container
          style={{
            maxWidth: 560,
            backgroundColor: "#ffffff",
            border: "1px solid #e7e5e4",
            borderRadius: 14,
            padding: "32px 32px 24px",
          }}
        >
          <Text style={{ margin: 0, fontSize: 13, fontWeight: 700, letterSpacing: "0.08em", color: RED }}>
            PORTO SPACE TEAM
          </Text>
          <Text style={{ margin: "14px 0 6px", fontSize: 22, lineHeight: "30px", fontWeight: 700, color: "#0c0a09" }}>
            {title}
          </Text>
          {paragraphs.map((p, i) => (
            <Text key={i} style={{ margin: "12px 0", fontSize: 15, lineHeight: "24px", color: "#44403c" }}>
              {p}
            </Text>
          ))}
          {details && details.length > 0 && (
            <Section
              style={{ margin: "18px 0", padding: "14px 16px", backgroundColor: "#fafaf9", border: "1px solid #e7e5e4", borderRadius: 10 }}
            >
              {details.map(([k, v]) => (
                <Text key={k} style={{ margin: "4px 0", fontSize: 14, lineHeight: "22px", color: "#44403c" }}>
                  <span style={{ color: "#78716c" }}>{k}: </span>
                  <strong style={{ color: "#0c0a09" }}>{v}</strong>
                </Text>
              ))}
            </Section>
          )}
          {cta && (
            <Section style={{ margin: "22px 0 8px" }}>
              <Button
                href={cta.url}
                style={{ backgroundColor: RED, color: "#ffffff", fontSize: 15, fontWeight: 600, padding: "12px 22px", borderRadius: 9, textDecoration: "none" }}
              >
                {cta.label}
              </Button>
            </Section>
          )}
          {cta && (
            <Text style={{ margin: "6px 0 0", fontSize: 12, color: "#78716c", wordBreak: "break-all" }}>{cta.url}</Text>
          )}
          <Hr style={{ borderColor: "#e7e5e4", margin: "26px 0 16px" }} />
          <Text style={{ margin: 0, fontSize: 12, lineHeight: "18px", color: "#78716c" }}>
            {footnote ?? "Porto Space Team · FEUP · Universidade do Porto"}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
