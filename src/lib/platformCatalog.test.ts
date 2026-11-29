import { describe, expect, it } from "vitest";
import { normalizePlatformName, platformOptionsFor } from "./platformCatalog";

describe("platform catalog", () => {
  it("provides relevant domestic and international platform choices", () => {
    const apiNames = platformOptionsFor("api_credential").map((option) => option.name);
    expect(apiNames).toContain("OpenAI");
    expect(apiNames).toContain("DeepSeek");
    expect(apiNames).toContain("阿里云");
    expect(apiNames).not.toContain("MongoDB Atlas");
  });

  it("normalizes known aliases while preserving custom platforms", () => {
    expect(normalizePlatformName("aws")).toBe("Amazon Web Services");
    expect(normalizePlatformName("  aliyun ")).toBe("阿里云");
    expect(normalizePlatformName("我的家庭服务器")).toBe("我的家庭服务器");
  });

  it("suggests the platforms that issue keys and certificates", () => {
    const keyPlatforms = platformOptionsFor("secret_file").map((option) => option.name);
    expect(keyPlatforms).toEqual(
      expect.arrayContaining([
        "微信支付",
        "支付宝",
        "微信公众平台",
        "Apple Developer",
        "OpenSSH",
        "Let's Encrypt",
      ]),
    );
    expect(normalizePlatformName("wxpay")).toBe("微信支付");
    expect(normalizePlatformName("小程序")).toBe("微信公众平台");
    // Payment keys are not API credentials, but Apple's are both.
    const apiPlatforms = platformOptionsFor("api_credential").map((option) => option.name);
    expect(apiPlatforms).not.toContain("微信支付");
    expect(apiPlatforms).toContain("Apple Developer");
  });
});
