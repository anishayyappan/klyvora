export type EmailBlockType =
  | "header"
  | "text"
  | "image"
  | "button"
  | "product_card"
  | "divider"
  | "spacer"
  | "footer"
  | "custom_html";

export interface EmailBlock {
  id: string;
  type: EmailBlockType;
  props: Record<string, string | number | boolean | undefined>;
}

export interface EmailDesign {
  backgroundColor?: string;
  contentWidth?: number;
  fontFamily?: string;
  blocks: EmailBlock[];
}

export function sanitizeHtmlFragment(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function interpolateVariables(
  input: string,
  vars: Record<string, string>
): string {
  return input.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    return vars[key] ?? "";
  });
}

export function compileEmailDesign(
  design: EmailDesign,
  vars: Record<string, string> = {}
): { html: string; text: string } {
  const bg = design.backgroundColor || "#F8FAFC";
  const width = design.contentWidth || 600;
  const font =
    design.fontFamily || "Arial, Helvetica, sans-serif";

  const htmlRows: string[] = [];
  const textLines: string[] = [];

  for (const block of design.blocks || []) {
    switch (block.type) {
      case "header": {
        const title = escapeHtml(String(block.props.title || "klyvora"));
        const bgHex = String(block.props.backgroundColor || "#00337C");
        const colorHex = String(block.props.textColor || "#FFFFFF");
        htmlRows.push(
          `<tr><td style="background:${bgHex};color:${colorHex};padding:24px;text-align:center;font-size:22px;font-weight:bold;">${title}</td></tr>`
        );
        textLines.push(String(block.props.title || "klyvora"), "");
        break;
      }
      case "text": {
        const raw = String(block.props.content || "");
        const align = String(block.props.align || "left");
        const color = String(block.props.color || "#0F172A");
        const fontSize = Number(block.props.fontSize || 15);
        htmlRows.push(
          `<tr><td style="padding:16px 24px;text-align:${align};color:${color};font-size:${fontSize}px;line-height:1.6;">${escapeHtml(raw).replace(/\n/g, "<br/>")}</td></tr>`
        );
        textLines.push(raw, "");
        break;
      }
      case "image": {
        const src = String(block.props.src || "");
        const alt = escapeHtml(String(block.props.alt || ""));
        if (src) {
          htmlRows.push(
            `<tr><td style="padding:12px 24px;text-align:center;"><img src="${escapeHtml(src)}" alt="${alt}" style="max-width:100%;height:auto;border:0;display:block;margin:0 auto;" /></td></tr>`
          );
          textLines.push(`[Image: ${alt || src}]`, "");
        }
        break;
      }
      case "button": {
        const label = escapeHtml(String(block.props.label || "Shop Now"));
        const url = escapeHtml(String(block.props.url || "#"));
        const btnBg = String(block.props.backgroundColor || "#00337C");
        const btnColor = String(block.props.textColor || "#FFFFFF");
        htmlRows.push(
          `<tr><td style="padding:16px 24px;text-align:center;"><a href="${url}" style="display:inline-block;background:${btnBg};color:${btnColor};text-decoration:none;padding:12px 28px;border-radius:6px;font-weight:bold;font-size:14px;">${label}</a></td></tr>`
        );
        textLines.push(`${String(block.props.label || "Shop Now")}: ${String(block.props.url || "#")}`, "");
        break;
      }
      case "product_card": {
        const title = escapeHtml(String(block.props.title || "Featured Product"));
        const price = escapeHtml(String(block.props.price || "₹999"));
        const url = escapeHtml(String(block.props.url || "#"));
        const imageUrl = String(block.props.imageUrl || "");
        htmlRows.push(
          `<tr><td style="padding:16px 24px;"><table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;"><tr>${
            imageUrl
              ? `<td width="120" style="padding:12px;"><img src="${escapeHtml(imageUrl)}" alt="${title}" width="100" style="display:block;border-radius:4px;" /></td>`
              : ""
          }<td style="padding:12px;vertical-align:middle;"><div style="font-size:16px;font-weight:bold;color:#0F172A;">${title}</div><div style="font-size:14px;color:#00337C;font-weight:bold;margin:6px 0;">${price}</div><a href="${url}" style="font-size:13px;color:#00337C;font-weight:bold;text-decoration:underline;">View Product</a></td></tr></table></td></tr>`
        );
        textLines.push(`${title} (${price}) - ${url}`, "");
        break;
      }
      case "divider": {
        htmlRows.push(
          `<tr><td style="padding:8px 24px;"><hr style="border:none;border-top:1px solid #E2E8F0;margin:0;" /></td></tr>`
        );
        textLines.push("---", "");
        break;
      }
      case "spacer": {
        const height = Number(block.props.height || 20);
        htmlRows.push(`<tr><td style="height:${height}px;line-height:${height}px;">&nbsp;</td></tr>`);
        break;
      }
      case "custom_html": {
        const safe = sanitizeHtmlFragment(String(block.props.html || ""));
        htmlRows.push(`<tr><td style="padding:12px 24px;">${safe}</td></tr>`);
        break;
      }
      case "footer": {
        const company = escapeHtml(String(block.props.company || "klyvora Merchant"));
        const address = escapeHtml(String(block.props.address || ""));
        htmlRows.push(
          `<tr><td style="padding:24px;background:#F1F5F9;color:#64748B;font-size:12px;text-align:center;line-height:1.5;"><div>${company}${address ? ` · ${address}` : ""}</div><div style="margin-top:8px;"><a href="{{unsubscribe_url}}" style="color:#00337C;text-decoration:underline;">Unsubscribe</a> from marketing emails</div></td></tr>`
        );
        textLines.push(`Unsubscribe: {{unsubscribe_url}}`);
        break;
      }
    }
  }

  const rawHtml = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:${bg};font-family:${font};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${bg};padding:24px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="${width}" cellpadding="0" cellspacing="0" style="max-width:${width}px;width:100%;background:#FFFFFF;border-radius:8px;overflow:hidden;border:1px solid #E2E8F0;">
          ${htmlRows.join("\n")}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    html: interpolateVariables(rawHtml, vars),
    text: interpolateVariables(textLines.join("\n").trim(), vars),
  };
}
