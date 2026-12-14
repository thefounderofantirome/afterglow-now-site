window.KITFERRY_SITE_CONFIG = {
  productVersion: "1.1.0",
  accountApiBase: "https://account.afterglow.now",
  supportEmail: "support@kitferry.app",
  salesEmail: "support@kitferry.app",
  analytics: {
    enabled: true,
    posthogKey: "",
    posthogHost: ""
  },
  downloads: {
    windowsInstallerUrl: "https://downloads.kitferry.app/v1.1.0/KitFerry-Setup-1.1.0-x64.exe",
    windowsPortableUrl: "https://downloads.kitferry.app/v1.1.0/KitFerry-Portable-1.1.0-x64.exe",
    macUniversalUrl: ""
  },
  checkoutUrls: {
    personal_30d: "https://pay.airwallex.com/sgobf2i34fkwan0ap07niavcn9w",
    shop_pro_monthly: "https://pay.airwallex.com/sgltavu7wodq8plfpg0102ksb3s",
    shop_pro_quarterly: "https://pay.airwallex.com/sgwleu29zujn7n5r8vazja652hc",
    shop_pro_annual: "https://pay.airwallex.com/sg7eeioq6tyjljebt4vbnq3vbsn",
    // Multi-Store (from $999/year for 10+ benches) uses invoice and custom-seat quote checkout via salesEmail.
    multi_store_annual: ""
  }
};
