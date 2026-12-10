<script setup lang="ts">
import {useSettingStore} from '~/store/useSettingStore';
import type {StoreSetting} from '~/api/settings/store-setting/model';

const settingStore = useSettingStore();
const setting = computed(() => settingStore.setting as StoreSetting | null);

/** 只允许站内路径与 http(s) 外链，避免后台误填 javascript: 等地址 */
const safeLink = (value?: string) => {
  const url = String(value ?? '').trim();
  if (!url) {
    return '';
  }
  if (url.startsWith('/')) {
    return url;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return url;
    }
  } catch {
    // ignore invalid URL
  }
  return '';
};

const downloadUrl = computed(() => safeLink(setting.value?.downloadFileUrl));
const purchaseUrl = computed(() => safeLink(setting.value?.downloadPurchaseUrl));
const downloadIsExternal = computed(() => /^https?:\/\//i.test(downloadUrl.value));
const purchaseIsInternal = computed(() => purchaseUrl.value.startsWith('/'));
const siteName = computed(() => setting.value?.websiteName || '波猫喵喵');

useHead({
  title: computed(() => `${siteName.value} - 授权端下载与购买`),
  meta: [
    {
      name: 'description',
      content: computed(
        () =>
          `下载${siteName.value}授权端，购买正版授权码。官方安装包、一码一机、安全签名校验，激活后解锁完整后台。`
      )
    }
  ]
});
</script>

<template>
  <div class="download-page">
    <!-- Hero -->
    <section class="download-hero">
      <div class="download-hero__glow download-hero__glow--one" aria-hidden="true"></div>
      <div class="download-hero__glow download-hero__glow--two" aria-hidden="true"></div>
      <common-download-hero-grid />

      <div class="download-container download-hero__inner">
        <div class="download-hero__copy">
          <div class="download-eyebrow">
            <span class="download-eyebrow__dot"></span>
            BOMAO LICENSE CENTER
          </div>
          <h1 class="download-hero__title">
            <span class="download-gradient-text">波猫商店</span>
          </h1>
          <h2 class="download-hero__subtitle">授权端下载与购买中心</h2>
          <p class="download-hero__desc">
            为你的服务器获取正版授权。下载官方安装包，购买授权码后一键激活，
            一码一机、安全可控，让部署和交付更简单。
          </p>

          <div class="download-hero__actions">
            <a
              v-if="downloadUrl"
              :href="downloadUrl"
              class="download-btn download-btn--primary"
              :target="downloadIsExternal ? '_blank' : undefined"
              :rel="downloadIsExternal ? 'noopener noreferrer' : undefined"
            >
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 3v12"/>
                <path d="m7 11 5 5 5-5"/>
                <path d="M5 21h14"/>
              </svg>
              下载授权端
            </a>
            <span v-else class="download-btn download-btn--primary is-disabled">
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 3v12"/>
                <path d="m7 11 5 5 5-5"/>
                <path d="M5 21h14"/>
              </svg>
              下载地址待配置
            </span>

            <nuxt-link
              v-if="!purchaseUrl"
              to="/"
              class="download-btn download-btn--ghost"
            >
              浏览本站商品
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12h14"/>
                <path d="m13 6 6 6-6 6"/>
              </svg>
            </nuxt-link>
            <nuxt-link
              v-else-if="purchaseIsInternal"
              :to="purchaseUrl"
              class="download-btn download-btn--ghost"
            >
              购买授权码
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12h14"/>
                <path d="m13 6 6 6-6 6"/>
              </svg>
            </nuxt-link>
            <a
              v-else
              :href="purchaseUrl"
              class="download-btn download-btn--ghost"
              target="_blank"
              rel="noopener noreferrer"
            >
              购买授权码
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12h14"/>
                <path d="m13 6 6 6-6 6"/>
              </svg>
            </a>
          </div>

          <div class="download-trust">
            <span>官方发布</span>
            <span>一码一机</span>
            <span>Ed25519 签名</span>
            <span>售后支持</span>
          </div>
        </div>

        <div class="download-hero__visual" aria-hidden="true">
          <div class="license-window">
            <div class="license-window__bar">
              <span class="license-window__dots"><i></i><i></i><i></i></span>
              <span class="license-window__name">bomao-license</span>
              <span class="license-window__state">LICENSED</span>
            </div>
            <div class="license-window__body">
              <div class="license-window__status">
                <span class="license-window__pulse"></span>
                授权状态正常
              </div>
              <div class="license-window__grid">
                <div class="license-window__cell">
                  <span>授权产品</span>
                  <strong>波猫喵喵</strong>
                </div>
                <div class="license-window__cell">
                  <span>设备绑定</span>
                  <strong>1 / 1</strong>
                </div>
                <div class="license-window__cell">
                  <span>签名算法</span>
                  <strong>Ed25519</strong>
                </div>
                <div class="license-window__cell">
                  <span>心跳校验</span>
                  <strong>已连接</strong>
                </div>
              </div>
              <div class="license-window__code">
                <div class="license-window__code-line">
                  <span>$</span> bomao-license verify
                </div>
                <div class="license-window__code-ok">✓ license valid · device bound</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Feature strip -->
    <section class="download-section download-section--tight">
      <div class="download-container">
        <div class="download-features">
          <article class="download-feature download-feature--tall">
            <div class="download-feature__head">
              <span class="download-feature__eyebrow">OFFICIAL PACKAGE</span>
              <h3>官方安装包</h3>
              <p>从站点配置的官方地址下载，避免第三方篡改。</p>
            </div>
            <div class="feature-visual feature-visual--download" aria-hidden="true">
              <svg class="feature-visual__line" viewBox="0 0 320 180" preserveAspectRatio="none">
                <path d="M10 146 C 76 96, 138 158, 214 92 S 292 58, 312 32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
              </svg>
              <span class="float-tile float-tile--1">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 3v12"/>
                  <path d="m7 11 5 5 5-5"/>
                  <path d="M5 21h14"/>
                </svg>
              </span>
              <span class="float-tile float-tile--2">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m21 8-9-5-9 5 9 5 9-5Z"/>
                  <path d="M3 8v8l9 5 9-5V8"/>
                  <path d="M12 13v8"/>
                </svg>
              </span>
              <span class="float-tile float-tile--3">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 3 4 6.5v5.2c0 4.6 3.4 8.2 8 9.3 4.6-1.1 8-4.7 8-9.3V6.5L12 3Z"/>
                  <path d="m9 12 2 2 4-4"/>
                </svg>
              </span>
              <span class="float-tile float-tile--4">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/>
                  <path d="M14 2v6h6"/>
                  <path d="M12 18v-6"/>
                  <path d="m9 15 3 3 3-3"/>
                </svg>
              </span>
            </div>
          </article>

          <article class="download-feature download-feature--metric">
            <span class="download-feature__eyebrow">ONE CODE</span>
            <h3>一码一机</h3>
            <div class="feature-metrics">
              <div class="feature-metric">
                <strong>1</strong>
                <span>个授权码</span>
              </div>
              <div class="feature-metric">
                <strong>1</strong>
                <span>台设备</span>
              </div>
            </div>
            <p>每个授权码同一时间只绑定一台服务端设备。</p>
          </article>

          <article class="download-feature download-feature--signature">
            <span class="download-feature__eyebrow">SECURE</span>
            <h3>签名校验</h3>
            <div class="signature-visual" aria-hidden="true">
              <div class="signature-card">
                <div class="signature-card__bar">
                  <span class="signature-card__dot"></span>
                  ED25519
                </div>
                <div class="signature-card__code">
                  <span>bomao-license verify</span>
                  <span class="signature-card__ok">✓ SIGNATURE VALID</span>
                </div>
              </div>
            </div>
            <p>授权令牌使用 Ed25519 签名，心跳持续验证。</p>
          </article>

          <article class="download-feature download-feature--support">
            <span class="download-feature__eyebrow">SUPPORT</span>
            <h3>售后支持</h3>
            <div class="support-metric">
              <strong>随时</strong>
              <span>联系站点客服</span>
            </div>
            <p>激活、换绑或使用问题，都可以联系站点客服。</p>
          </article>

          <article class="download-feature download-feature--wide">
            <div class="download-feature__head">
              <span class="download-feature__eyebrow">FLEXIBLE</span>
              <h3>灵活授权</h3>
              <p>支持月付、年付与永久授权，按需选择授权时长。</p>
            </div>
            <div class="plan-visual" aria-hidden="true">
              <span class="plan-orb plan-orb--month">月付</span>
              <span class="plan-orb plan-orb--year">年付</span>
              <span class="plan-orb plan-orb--forever">永久</span>
            </div>
          </article>

          <article class="download-feature download-feature--activate">
            <span class="download-feature__eyebrow">ACTIVATE</span>
            <h3>一键激活</h3>
            <div class="activate-visual" aria-hidden="true">
              <div class="activate-box">
                <span class="activate-box__check">✓</span>
                <span class="activate-box__title">已激活</span>
                <span class="activate-box__meta">LICENSE ACTIVE</span>
              </div>
            </div>
            <p>购买授权码后在授权页输入即可激活，立即解锁完整后台。</p>
          </article>
        </div>
      </div>
    </section>

    <!-- Download & purchase -->
    <section class="download-section">
      <div class="download-container">
        <div class="download-section__head">
          <div class="download-eyebrow">GET STARTED</div>
          <h2>获取波猫喵喵</h2>
          <p>先下载授权端，或直接购买授权码。两者都准备好之后，即可完成激活。</p>
        </div>

        <div class="download-options">
          <article class="download-option download-option--download">
            <div class="download-option__top">
              <div class="download-option__icon">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 3v12"/>
                  <path d="m7 11 5 5 5-5"/>
                  <path d="M5 21h14"/>
                </svg>
              </div>
              <span class="download-option__tag">免费下载</span>
            </div>
            <h3>下载授权端</h3>
            <p class="download-option__desc">
              下载官方授权端安装包，部署到你的服务器。未激活时可进入独立授权页，激活后解锁完整后台。
            </p>
            <div class="download-option__meta">
              <span>官方发布</span>
              <span>持续更新</span>
              <span>部署即用</span>
            </div>
            <div class="download-option__action">
              <a
                v-if="downloadUrl"
                :href="downloadUrl"
                class="download-btn download-btn--primary download-btn--block"
                :target="downloadIsExternal ? '_blank' : undefined"
                :rel="downloadIsExternal ? 'noopener noreferrer' : undefined"
              >
                下载安装包
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 3v12"/>
                  <path d="m7 11 5 5 5-5"/>
                  <path d="M5 21h14"/>
                </svg>
              </a>
              <span v-else class="download-btn download-btn--block is-disabled">
                管理员暂未配置下载地址
              </span>
              <p class="download-option__note">
                下载后请妥善保存安装包。激活需要单独购买授权码。
              </p>
            </div>
          </article>

          <article class="download-option download-option--buy">
            <div class="download-option__top">
              <div class="download-option__icon">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="8" cy="15" r="4"/>
                  <path d="m11 12 8-8"/>
                  <path d="m17 4 3 3"/>
                  <path d="m14 7 3 3"/>
                </svg>
              </div>
              <span class="download-option__tag download-option__tag--accent">官方授权</span>
            </div>
            <h3>购买授权码</h3>
            <p class="download-option__desc">
              选择适合的授权时长并完成购买，获得专属授权码。一个授权码绑定一台服务端设备，支持后台审核换绑。
            </p>
            <div class="download-option__meta">
              <span>月付 / 年付 / 永久</span>
              <span>一码一机</span>
              <span>支持换绑</span>
            </div>
            <div class="download-option__action">
              <nuxt-link
                v-if="!purchaseUrl"
                to="/"
                class="download-btn download-btn--soft download-btn--block"
              >
                浏览本站商品
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14"/>
                  <path d="m13 6 6 6-6 6"/>
                </svg>
              </nuxt-link>
              <nuxt-link
                v-else-if="purchaseIsInternal"
                :to="purchaseUrl"
                class="download-btn download-btn--soft download-btn--block"
              >
                前往购买授权码
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14"/>
                  <path d="m13 6 6 6-6 6"/>
                </svg>
              </nuxt-link>
              <a
                v-else
                :href="purchaseUrl"
                class="download-btn download-btn--soft download-btn--block"
                target="_blank"
                rel="noopener noreferrer"
              >
                前往购买授权码
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14"/>
                  <path d="m13 6 6 6-6 6"/>
                </svg>
              </a>
              <p class="download-option__note">
                购买后请妥善保存授权码。外部渠道购买请以对应卖家交付为准。
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- Steps -->
    <section class="download-section download-section--soft">
      <div class="download-container">
        <div class="download-section__head">
          <div class="download-eyebrow">HOW IT WORKS</div>
          <h2>三步完成激活</h2>
          <p>从购买到使用，只需要几分钟。</p>
        </div>
        <ol class="download-steps">
          <li class="download-step">
            <span class="download-step__number">01</span>
            <div class="download-step__body">
              <h3>购买授权码</h3>
              <p>在购买页选择授权时长并完成支付，获取你的专属授权码。</p>
            </div>
          </li>
          <li class="download-step">
            <span class="download-step__number">02</span>
            <div class="download-step__body">
              <h3>下载并部署</h3>
              <p>下载官方授权端安装包，部署到你的服务器并启动服务。</p>
            </div>
          </li>
          <li class="download-step">
            <span class="download-step__number">03</span>
            <div class="download-step__body">
              <h3>激活并开始使用</h3>
              <p>打开后台跳转到授权页，输入授权码完成激活，解锁完整后台。</p>
            </div>
          </li>
        </ol>
      </div>
    </section>

    <!-- FAQ -->
    <section class="download-section">
      <div class="download-container download-faq-layout">
        <div class="download-faq-intro">
          <div class="download-eyebrow">FAQ</div>
          <h2>常见问题</h2>
          <p>如果这里没有解决你的问题，请联系站点客服。</p>
        </div>
        <div class="download-faq">
          <details class="download-faq__item">
            <summary>授权码可以在多台服务器上使用吗？</summary>
            <p>不可以。一个授权码同一时间只能绑定一台服务端设备，不能重复使用。</p>
          </details>
          <details class="download-faq__item">
            <summary>更换服务器需要重新购买吗？</summary>
            <p>不需要。可以在授权页提交换绑申请，由管理员审核通过后迁移到新设备。换绑需要遵守冷却时间和次数限制。</p>
          </details>
          <details class="download-faq__item">
            <summary>未激活可以正常使用后台吗？</summary>
            <p>未授权时后台会跳转到独立授权页，激活成功后才能访问完整后台；前台会显示未授权水印。</p>
          </details>
          <details class="download-faq__item">
            <summary>购买后在哪里查看授权码？</summary>
            <p>本站购买可以在订单详情中查看交付的授权码。通过外部渠道购买时，请以对应卖家的交付内容为准。</p>
          </details>
        </div>
      </div>
    </section>

    <!-- Bottom CTA -->
    <section class="download-section download-section--last">
      <div class="download-container">
        <div class="download-cta">
          <div class="download-cta__grid" aria-hidden="true"></div>
          <div class="download-cta__glow" aria-hidden="true"></div>
          <div
            class="download-cta__glow download-cta__glow--small"
            aria-hidden="true"
          ></div>
          <div class="download-cta__copy">
            <div class="download-cta__eyebrow">GET LICENSED</div>
            <h2>准备好开始了吗？</h2>
            <p>下载授权端，或购买授权码激活你的专属服务。</p>
            <div class="download-cta__points">
              <span>官方安装包</span>
              <span>一码一机</span>
              <span>安全激活</span>
            </div>
          </div>
          <div class="download-cta__actions">
            <a
              v-if="downloadUrl"
              :href="downloadUrl"
              class="download-btn download-btn--light"
              :target="downloadIsExternal ? '_blank' : undefined"
              :rel="downloadIsExternal ? 'noopener noreferrer' : undefined"
            >
              下载授权端
            </a>
            <span v-else class="download-btn download-btn--light is-disabled">
              下载地址待配置
            </span>
            <nuxt-link
              v-if="!purchaseUrl"
              to="/"
              class="download-btn download-btn--outline-light"
            >
              浏览本站商品
            </nuxt-link>
            <nuxt-link
              v-else-if="purchaseIsInternal"
              :to="purchaseUrl"
              class="download-btn download-btn--outline-light"
            >
              购买授权码
            </nuxt-link>
            <a
              v-else
              :href="purchaseUrl"
              class="download-btn download-btn--outline-light"
              target="_blank"
              rel="noopener noreferrer"
            >
              购买授权码
            </a>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped lang="less">
.download-page {
  min-height: 100%;
  background: var(--bomaos-back);
  color: var(--bomaos-text-color);
  padding-bottom: 64px;
}

.download-container {
  width: 100%;
  max-width: 1000px;
  margin: 0 auto;
  padding: 0 24px;
  box-sizing: border-box;
}

.download-gradient-text {
  background: linear-gradient(
    115deg,
    var(--bomaos-color-primary) 0%,
    color-mix(in srgb, var(--bomaos-color-primary) 52%, #ffffff) 100%
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.download-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: var(--bomaos-color-primary-text);
  text-transform: uppercase;
}

.download-eyebrow__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--bomaos-color-primary);
  box-shadow: 0 0 0 4px var(--bomaos-color-1);
}

/* ---------- Hero ---------- */
.download-hero {
  position: relative;
  overflow: hidden;
  padding: 72px 0 58px;
}

.download-hero__glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(20px);
  pointer-events: none;
}

.download-hero__glow--one {
  width: 340px;
  height: 340px;
  right: 6%;
  top: 12%;
}

.download-hero__glow--two {
  width: 220px;
  height: 220px;
  left: -60px;
  bottom: -80px;
}

.download-hero__inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
  gap: 48px;
  align-items: center;
}

.download-hero__copy {
  animation: download-rise 0.65s ease both;
}

.download-hero__title {
  margin: 18px 0 0;
  font-size: clamp(44px, 7vw, 68px);
  line-height: 1.04;
  font-weight: 800;
  letter-spacing: -0.04em;
  color: var(--bomaos-gray-10);
}

.download-hero__subtitle {
  margin: 14px 0 0;
  font-size: clamp(22px, 3vw, 30px);
  line-height: 1.25;
  font-weight: 700;
  color: var(--bomaos-gray-10);
}

.download-hero__desc {
  margin: 18px 0 0;
  max-width: 520px;
  font-size: 15px;
  line-height: 1.9;
  color: var(--bomaos-text-color-2);
}

.download-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 30px;
}

.download-trust {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-top: 26px;
  font-size: 12px;
  color: var(--bomaos-text-color-2);
}

.download-trust span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.download-trust span::before {
  content: "";
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--bomaos-color-primary);
  opacity: 0.7;
}

/* Buttons */
.download-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 46px;
  padding: 0 22px;
  border-radius: 12px;
  border: 1px solid transparent;
  font-size: 14px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    opacity 0.2s ease;
}

.download-btn:hover {
  transform: translateY(-1px);
}

.download-btn--primary {
  color: #fff;
  background: linear-gradient(
    135deg,
    var(--bomaos-color-primary) 0%,
    color-mix(in srgb, var(--bomaos-color-primary) 68%, #ffffff) 100%
  );
  box-shadow: 0 12px 30px color-mix(in srgb, var(--bomaos-color-primary) 30%, transparent);
}

.download-btn--primary:hover {
  box-shadow: 0 16px 36px color-mix(in srgb, var(--bomaos-color-primary) 38%, transparent);
}

.download-btn--ghost {
  color: var(--bomaos-color-primary-text);
  background: var(--bomaos-background-color);
  border-color: color-mix(in srgb, var(--bomaos-color-primary) 26%, transparent);
}

.download-btn--ghost:hover {
  border-color: color-mix(in srgb, var(--bomaos-color-primary) 55%, transparent);
  background: var(--bomaos-color-2);
}

.download-btn--soft {
  color: var(--bomaos-color-primary-text);
  background: var(--bomaos-color-1);
  border-color: color-mix(in srgb, var(--bomaos-color-primary) 20%, transparent);
}

.download-btn--soft:hover {
  background: var(--bomaos-color-2);
}

.download-btn--light {
  color: color-mix(in srgb, var(--bomaos-color-primary) 62%, #000000);
  background: #fff;
  border-color: rgba(255, 255, 255, 0.7);
}

.download-btn--light:hover {
  background: #f5faff;
  border-color: #fff;
}

.download-btn--outline-light {
  color: #fff;
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.42);
}

.download-btn--outline-light:hover {
  background: rgba(255, 255, 255, 0.14);
  border-color: rgba(255, 255, 255, 0.7);
}

.download-btn--block {
  width: 100%;
}

.download-btn.is-disabled,
.download-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
  transform: none;
  box-shadow: none;
}

/* License window visual */
.download-hero__visual {
  position: relative;
  animation: download-rise 0.8s 0.12s ease both;
}

.license-window {
  position: relative;
  z-index: 2;
  border-radius: 18px;
  overflow: hidden;
  background: var(--bomaos-background-color);
  border: 1px solid color-mix(in srgb, var(--bomaos-gray-10) 10%, transparent);
  box-shadow: 0 30px 70px color-mix(in srgb, var(--bomaos-gray-9) 16%, transparent);
  transform: perspective(1000px) rotateY(-7deg) rotateX(3deg);
  transition: transform 0.5s ease;
}

.license-window:hover {
  transform: perspective(1000px) rotateY(-3deg) rotateX(1deg) translateY(-4px);
}

.license-window__bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: var(--bomaos-surface-soft);
  border-bottom: 1px solid color-mix(in srgb, var(--bomaos-gray-10) 8%, transparent);
}

.license-window__dots {
  display: inline-flex;
  gap: 5px;
}

.license-window__dots i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--bomaos-gray-10) 18%, transparent);
}

.license-window__dots i:first-child {
  background: #ff6b6b;
}

.license-window__dots i:nth-child(2) {
  background: #f7c948;
}

.license-window__dots i:nth-child(3) {
  background: #3ddc97;
}

.license-window__name {
  flex: 1;
  font-size: 12px;
  color: var(--bomaos-text-color-2);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.license-window__state {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.1em;
  color: #21a366;
  background: #21a36614;
  border-radius: 999px;
  padding: 4px 8px;
}

.license-window__body {
  padding: 20px;
}

.license-window__status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #21a366;
}

.license-window__pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #21a366;
  box-shadow: 0 0 0 0 #21a36666;
  animation: license-pulse 2s infinite;
}

.license-window__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 16px;
}

.license-window__cell {
  padding: 12px;
  border-radius: 10px;
  background: var(--bomaos-surface-soft);
  border: 1px solid color-mix(in srgb, var(--bomaos-gray-10) 6%, transparent);
}

.license-window__cell span {
  display: block;
  font-size: 11px;
  color: var(--bomaos-text-color-2);
}

.license-window__cell strong {
  display: block;
  margin-top: 5px;
  font-size: 13px;
  font-weight: 700;
  color: var(--bomaos-gray-10);
}

.license-window__code {
  margin-top: 14px;
  border-radius: 12px;
  padding: 14px;
  background: #17181c;
  color: #d7dae0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.7;
}

.license-window__code-line span {
  color: #7bd88f;
  margin-right: 6px;
}

.license-window__code-ok {
  color: #7bd88f;
}

.license-orb {
  position: absolute;
  z-index: 1;
  width: 240px;
  height: 240px;
  right: -30px;
  bottom: -50px;
  border-radius: 50%;
  background: radial-gradient(
    circle at 35% 35%,
    color-mix(in srgb, var(--bomaos-color-primary) 42%, transparent),
    transparent 68%
  );
  filter: blur(12px);
  animation: license-float 9s ease-in-out infinite;
}

/* ---------- Sections ---------- */
.download-section {
  padding: 58px 0;
}

.download-section--tight {
  padding: 34px 0 12px;
  background:
    radial-gradient(
      620px 320px at 4% 0%,
      color-mix(in srgb, var(--bomaos-color-primary) 7%, transparent),
      transparent 62%
    ),
    radial-gradient(
      520px 280px at 98% 8%,
      rgba(255, 175, 220, 0.1),
      transparent 66%
    );
}

html.van-theme-dark .download-section--tight {
  background: radial-gradient(
    620px 320px at 4% 0%,
    color-mix(in srgb, var(--bomaos-color-primary) 8%, transparent),
    transparent 62%
  );
}

.download-section--soft {
  background:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--bomaos-color-primary) 4%, transparent),
      transparent 70%
    ),
    var(--bomaos-surface-soft);
  border-top: 1px solid color-mix(in srgb, var(--bomaos-gray-10) 6%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--bomaos-gray-10) 6%, transparent);
}

.download-section--last {
  padding-top: 24px;
  padding-bottom: 0;
}

.download-section__head {
  max-width: 620px;
  margin: 0 auto 30px;
  text-align: center;
}

.download-section__head h2,
.download-faq-intro h2 {
  margin: 10px 0 0;
  font-size: clamp(26px, 3.4vw, 34px);
  line-height: 1.2;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--bomaos-gray-10);
}

.download-section__head p,
.download-faq-intro p {
  margin: 10px 0 0;
  font-size: 14px;
  line-height: 1.8;
  color: var(--bomaos-text-color-2);
}

/* Feature bento */
.download-features {
  display: grid;
  grid-template-columns: 1.1fr 1.05fr 0.86fr 0.97fr;
  grid-template-rows: minmax(215px, auto) minmax(200px, auto);
  gap: 14px;
}

.download-feature {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 22px;
  border-radius: 16px;
  background:
    linear-gradient(
      155deg,
      color-mix(in srgb, var(--bomaos-color-primary) 3%, transparent),
      transparent 52%
    ),
    var(--bomaos-background-color);
  border: 1px solid color-mix(in srgb, var(--bomaos-gray-10) 7%, transparent);
  box-shadow: 0 12px 30px color-mix(in srgb, var(--bomaos-gray-9) 4%, transparent);
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.download-feature:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--bomaos-color-primary) 24%, transparent);
  box-shadow: 0 18px 40px color-mix(in srgb, var(--bomaos-gray-9) 7%, transparent);
}

.download-feature--tall {
  grid-column: 1;
  grid-row: 1 / span 2;
  padding-bottom: 0;
}

.download-feature--metric {
  grid-column: 2;
  grid-row: 1;
}

.download-feature--signature {
  grid-column: 3;
  grid-row: 1;
}

.download-feature--support {
  grid-column: 4;
  grid-row: 1;
}

.download-feature--wide {
  grid-column: 2 / span 2;
  grid-row: 2;
  flex-direction: row;
  align-items: center;
  gap: 20px;
}

.download-feature--activate {
  grid-column: 4;
  grid-row: 2;
}

.download-feature__eyebrow {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.15em;
  color: var(--bomaos-color-primary-text);
  opacity: 0.75;
}

.download-feature h3 {
  margin: 8px 0 0;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--bomaos-gray-10);
}

.download-feature p {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.8;
  color: var(--bomaos-text-color-2);
}

.download-feature__head {
  position: relative;
  z-index: 1;
}

/* Tall package card */
.feature-visual--download {
  position: relative;
  flex: 1;
  min-height: 225px;
  margin: 10px -22px 0;
  color: var(--bomaos-color-primary);
}

.feature-visual__line {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0.55;
}

.float-tile {
  position: absolute;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 14px;
  color: var(--bomaos-color-primary-text);
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid color-mix(in srgb, var(--bomaos-color-primary) 14%, transparent);
  box-shadow: 0 12px 28px color-mix(in srgb, var(--bomaos-color-primary) 12%, transparent);
  backdrop-filter: blur(4px);
}

.float-tile--1 {
  left: 13%;
  top: 24%;
  transform: rotate(-7deg);
}

.float-tile--2 {
  left: 43%;
  top: 48%;
  width: 58px;
  height: 58px;
  transform: rotate(4deg);
}

.float-tile--3 {
  right: 12%;
  top: 18%;
  transform: rotate(6deg);
}

.float-tile--4 {
  right: 22%;
  bottom: 8%;
  width: 46px;
  height: 46px;
  transform: rotate(-5deg);
}

/* Metrics card */
.feature-metrics {
  display: flex;
  gap: 22px;
  margin-top: auto;
  padding-top: 12px;
}

.feature-metric strong {
  display: block;
  font-size: clamp(38px, 4vw, 50px);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.05em;
  color: var(--bomaos-gray-10);
}

.feature-metric span {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  color: var(--bomaos-text-color-2);
}

.feature-metric + .feature-metric {
  position: relative;
  padding-left: 22px;
}

.feature-metric + .feature-metric::before {
  content: "";
  position: absolute;
  left: 0;
  top: 6px;
  bottom: 4px;
  width: 1px;
  background: color-mix(in srgb, var(--bomaos-gray-10) 10%, transparent);
}

.download-feature--metric p {
  margin-top: 12px;
}

/* Signature card */
.signature-visual {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  flex: 1;
  margin-top: 10px;
  padding-bottom: 10px;
}

.signature-card {
  width: 100%;
  overflow: hidden;
  border-radius: 12px;
  background: #151a22;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #dfe6f1;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  transform: rotate(-1.5deg);
}

.signature-card__bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  background: #1b222d;
  font-size: 9px;
  letter-spacing: 0.08em;
  color: #9fb0c8;
}

.signature-card__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #3fb950;
}

.signature-card__code {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px;
  font-size: 9px;
  line-height: 1.6;
}

.signature-card__ok {
  color: #3fb950;
}

/* Support card */
.support-metric {
  margin-top: auto;
  padding: 16px 0 8px;
}

.support-metric strong {
  display: block;
  font-size: clamp(34px, 3.6vw, 44px);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.05em;
  color: var(--bomaos-gray-10);
}

.support-metric span {
  display: block;
  margin-top: 8px;
  font-size: 11px;
  color: var(--bomaos-text-color-2);
}

.download-feature--support::after {
  content: "";
  position: absolute;
  right: -30px;
  bottom: -30px;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--bomaos-color-primary) 14%, transparent),
    transparent 70%
  );
  pointer-events: none;
}

/* Flexible license card */
.download-feature--wide .download-feature__head {
  flex: 1;
  min-width: 0;
}

.plan-visual {
  position: relative;
  flex: none;
  width: 230px;
  height: 140px;
}

.plan-visual::before {
  content: "";
  position: absolute;
  inset: 8px 0;
  background-image: radial-gradient(
    circle,
    color-mix(in srgb, var(--bomaos-gray-10) 14%, transparent) 1px,
    transparent 1px
  );
  background-size: 10px 10px;
  opacity: 0.35;
  -webkit-mask-image: radial-gradient(circle at center, #000, transparent 72%);
  mask-image: radial-gradient(circle at center, #000, transparent 72%);
}

.plan-orb {
  position: absolute;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 700;
  color: var(--bomaos-color-primary-text);
  background: var(--bomaos-color-2);
  border: 1px solid color-mix(in srgb, var(--bomaos-color-primary) 18%, transparent);
  backdrop-filter: blur(4px);
}

.plan-orb--month {
  left: 0;
  bottom: 6px;
  width: 66px;
  height: 66px;
}

.plan-orb--year {
  left: 58px;
  top: 0;
  width: 82px;
  height: 82px;
  background: color-mix(
    in srgb,
    var(--bomaos-color-primary) 10%,
    var(--bomaos-background-color)
  );
}

.plan-orb--forever {
  right: 0;
  bottom: 0;
  width: 96px;
  height: 96px;
  color: #fff;
  border: 0;
  background: linear-gradient(
    135deg,
    var(--bomaos-color-primary),
    color-mix(in srgb, var(--bomaos-color-primary) 60%, #ffffff)
  );
  box-shadow: 0 14px 30px color-mix(in srgb, var(--bomaos-color-primary) 22%, transparent);
}

/* Activation card */
.activate-visual {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  flex: 1;
  margin-top: 10px;
  padding-bottom: 10px;
}

.activate-box {
  position: relative;
  width: 138px;
  padding: 18px 14px 14px;
  border-radius: 16px;
  text-align: center;
  color: #fff;
  background: linear-gradient(150deg, #20c7b7, #0f8f96);
  transform: rotate(-3deg);
  box-shadow: 0 14px 28px rgba(16, 160, 150, 0.18);
}

.activate-box::before {
  content: "";
  position: absolute;
  inset: 6px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  pointer-events: none;
}

.activate-box__check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  font-size: 18px;
  font-weight: 700;
}

.activate-box__title {
  display: block;
  margin-top: 8px;
  font-size: 14px;
  font-weight: 700;
}

.activate-box__meta {
  display: block;
  margin-top: 2px;
  font-size: 8px;
  letter-spacing: 0.12em;
  opacity: 0.72;
}

/* Download / purchase cards */
.download-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.download-option {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding: 28px;
  border-radius: 18px;
  background: var(--bomaos-background-color);
  border: 1px solid color-mix(in srgb, var(--bomaos-gray-10) 8%, transparent);
  box-shadow: 0 18px 50px color-mix(in srgb, var(--bomaos-gray-9) 7%, transparent);
}

.download-option--download {
  border-color: color-mix(in srgb, var(--bomaos-color-primary) 22%, transparent);
}

.download-option--download::before {
  content: "";
  position: absolute;
  width: 220px;
  height: 220px;
  right: -90px;
  top: -100px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--bomaos-color-primary) 18%, transparent),
    transparent 70%
  );
}

.download-option__top {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.download-option__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 15px;
  color: #fff;
  background: linear-gradient(
    135deg,
    var(--bomaos-color-primary),
    color-mix(in srgb, var(--bomaos-color-primary) 62%, #ffffff)
  );
  box-shadow: 0 10px 24px color-mix(in srgb, var(--bomaos-color-primary) 24%, transparent);
}

.download-option--buy .download-option__icon {
  color: var(--bomaos-color-primary-text);
  background: var(--bomaos-color-1);
  box-shadow: none;
}

.download-option__tag {
  font-size: 11px;
  font-weight: 700;
  padding: 6px 10px;
  border-radius: 999px;
  color: var(--bomaos-text-color-2);
  background: var(--bomaos-surface-soft);
  border: 1px solid color-mix(in srgb, var(--bomaos-gray-10) 8%, transparent);
}

.download-option__tag--accent {
  color: var(--bomaos-color-primary-text);
  background: var(--bomaos-color-2);
  border-color: color-mix(in srgb, var(--bomaos-color-primary) 20%, transparent);
}

.download-option h3 {
  position: relative;
  margin: 22px 0 0;
  font-size: 22px;
  font-weight: 800;
  color: var(--bomaos-gray-10);
}

.download-option__desc {
  position: relative;
  margin: 10px 0 0;
  font-size: 13px;
  line-height: 1.85;
  color: var(--bomaos-text-color-2);
}

.download-option__meta {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.download-option__meta span {
  font-size: 11px;
  padding: 5px 9px;
  border-radius: 7px;
  color: var(--bomaos-text-color-2);
  background: var(--bomaos-surface-soft);
}

.download-option__action {
  position: relative;
  margin-top: auto;
  padding-top: 24px;
}

.download-option__note {
  margin: 12px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: var(--bomaos-text-color-2);
  opacity: 0.8;
}

/* Steps */
.download-steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: none;
}

.download-step {
  position: relative;
  display: flex;
  gap: 16px;
  padding: 24px;
  border-radius: 16px;
  background: var(--bomaos-background-color);
  border: 1px solid color-mix(in srgb, var(--bomaos-gray-10) 8%, transparent);
}

.download-step:not(:last-child)::after {
  content: "";
  position: absolute;
  top: 50%;
  right: -18px;
  width: 18px;
  height: 1px;
  background: color-mix(in srgb, var(--bomaos-color-primary) 30%, transparent);
}

.download-step__number {
  flex: none;
  font-size: 13px;
  font-weight: 800;
  color: var(--bomaos-color-primary-text);
  background: var(--bomaos-color-1);
  border-radius: 10px;
  width: 42px;
  height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.download-step h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--bomaos-gray-10);
}

.download-step p {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.75;
  color: var(--bomaos-text-color-2);
}

/* FAQ */
.download-faq-layout {
  display: grid;
  grid-template-columns: 0.8fr 1.2fr;
  gap: 48px;
  align-items: start;
}

.download-faq-intro {
  position: sticky;
  top: 100px;
}

.download-faq {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.download-faq__item {
  border-radius: 14px;
  background: var(--bomaos-background-color);
  border: 1px solid color-mix(in srgb, var(--bomaos-gray-10) 8%, transparent);
  overflow: hidden;
}

.download-faq__item summary {
  position: relative;
  list-style: none;
  cursor: pointer;
  padding: 18px 48px 18px 20px;
  font-size: 14px;
  font-weight: 600;
  color: var(--bomaos-gray-10);
}

.download-faq__item summary::-webkit-details-marker {
  display: none;
}

.download-faq__item summary::after {
  content: "+";
  position: absolute;
  right: 20px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 20px;
  font-weight: 400;
  line-height: 1;
  color: var(--bomaos-color-primary-text);
  transition: transform 0.2s ease;
}

.download-faq__item[open] summary::after {
  transform: translateY(-50%) rotate(45deg);
}

.download-faq__item p {
  margin: 0;
  padding: 0 20px 18px;
  font-size: 13px;
  line-height: 1.85;
  color: var(--bomaos-text-color-2);
}

/* Bottom CTA */
.download-cta {
  position: relative;
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 40px;
  padding: 44px;
  border-radius: 24px;
  color: #fff;
  background:
    radial-gradient(
      120% 180% at 0% 0%,
      rgba(255, 255, 255, 0.16),
      transparent 44%
    ),
    radial-gradient(
      90% 140% at 100% 100%,
      rgba(255, 255, 255, 0.12),
      transparent 54%
    ),
    linear-gradient(
      118deg,
      color-mix(in srgb, var(--bomaos-color-primary) 92%, #0b1b33) 0%,
      color-mix(in srgb, var(--bomaos-color-primary) 54%, #0a1220) 100%
    );
  border: 1px solid rgba(255, 255, 255, 0.18);
}

.download-cta__grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
  background-size: 42px 42px;
  -webkit-mask-image: linear-gradient(
    115deg,
    rgba(0, 0, 0, 0.55),
    transparent 62%
  );
  mask-image: linear-gradient(115deg, rgba(0, 0, 0, 0.55), transparent 62%);
  opacity: 0.55;
  pointer-events: none;
}

.download-cta__glow {
  position: absolute;
  width: 420px;
  height: 420px;
  right: -130px;
  top: -210px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(255, 255, 255, 0.22),
    transparent 68%
  );
  filter: blur(6px);
  pointer-events: none;
}

.download-cta__glow--small {
  width: 220px;
  height: 220px;
  right: auto;
  top: auto;
  left: -90px;
  bottom: -130px;
  opacity: 0.7;
}

.download-cta__copy {
  position: relative;
  z-index: 1;
  max-width: 560px;
}

.download-cta__eyebrow {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.18em;
  color: rgba(255, 255, 255, 0.7);
}

.download-cta h2 {
  margin: 10px 0 0;
  font-size: clamp(28px, 3.4vw, 38px);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.download-cta p {
  margin: 12px 0 0;
  max-width: 480px;
  font-size: 14px;
  line-height: 1.8;
  color: rgba(255, 255, 255, 0.8);
}

.download-cta__points {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-top: 18px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.72);
}

.download-cta__points span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.download-cta__points span::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.72);
  transform: rotate(45deg);
}

.download-cta__actions {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 230px;
}

.download-cta__actions .download-btn {
  width: 100%;
}

.download-cta__actions .download-btn:focus-visible {
  outline: 2px solid rgba(255, 255, 255, 0.9);
  outline-offset: 2px;
}

/* Dark mode adjustments */
html.van-theme-dark .license-window {
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: 0 30px 70px rgba(0, 0, 0, 0.4);
}

html.van-theme-dark .download-option {
  box-shadow: none;
}

html.van-theme-dark .download-feature,
html.van-theme-dark .download-feature:hover {
  box-shadow: none;
}

html.van-theme-dark .float-tile {
  background: var(--bomaos-surface-soft);
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: none;
}

html.van-theme-dark .plan-orb--forever,
html.van-theme-dark .activate-box {
  box-shadow: none;
}

/* Animations */
@keyframes download-rise {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes license-float {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  50% {
    transform: translateY(-14px) scale(1.03);
  }
}

@keyframes license-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(33, 163, 102, 0.45);
  }
  70% {
    box-shadow: 0 0 0 8px rgba(33, 163, 102, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(33, 163, 102, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .download-hero__copy,
  .download-hero__visual,
  .license-orb,
  .license-window__pulse {
    animation: none;
  }

  .license-window {
    transform: none;
  }

  .download-btn,
  .download-feature {
    transition: none;
  }
}

/* Tablet / mobile */
@media (max-width: 900px) {
  .download-hero {
    padding: 48px 0 38px;
  }

  .download-hero__inner {
    grid-template-columns: 1fr;
    gap: 34px;
  }

  .download-hero__visual {
    max-width: 560px;
    width: 100%;
    margin: 0 auto;
  }

  .license-window {
    transform: none;
  }

  .license-window:hover {
    transform: none;
  }

  .download-features {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto;
  }

  .download-feature--tall {
    grid-column: 1;
    grid-row: 1 / span 2;
  }

  .download-feature--metric {
    grid-column: 2;
    grid-row: 1;
  }

  .download-feature--signature {
    grid-column: 2;
    grid-row: 2;
  }

  .download-feature--support {
    grid-column: 1;
    grid-row: 3;
  }

  .download-feature--activate {
    grid-column: 2;
    grid-row: 3;
  }

  .download-feature--wide {
    grid-column: 1 / span 2;
    grid-row: 4;
  }

  .download-options,
  .download-steps {
    grid-template-columns: 1fr;
  }

  .download-step:not(:last-child)::after {
    display: none;
  }

  .download-faq-layout {
    grid-template-columns: 1fr;
    gap: 24px;
  }

  .download-faq-intro {
    position: static;
  }

  .download-cta {
    grid-template-columns: 1fr;
    gap: 26px;
    padding: 36px 30px;
  }

  .download-cta__copy {
    max-width: 620px;
    margin: 0 auto;
    text-align: center;
  }

  .download-cta p {
    margin-left: auto;
    margin-right: auto;
  }

  .download-cta__points {
    justify-content: center;
  }

  .download-cta__actions {
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: center;
    min-width: 0;
  }

  .download-cta__actions .download-btn {
    width: auto;
    min-width: 190px;
  }
}

@media (max-width: 640px) {
  .download-container {
    padding: 0 18px;
  }

  .download-page {
    padding-bottom: 40px;
  }

  .download-hero {
    padding: 38px 0 30px;
  }

  .download-hero__title {
    font-size: 44px;
  }

  .download-hero__subtitle {
    font-size: 23px;
  }

  .download-hero__desc {
    margin-top: 14px;
    font-size: 14px;
  }

  .download-hero__actions {
    flex-direction: column;
    align-items: stretch;
  }

  .download-btn {
    width: 100%;
  }

  .download-section {
    padding: 40px 0;
  }

  .download-section--tight {
    padding: 12px 0 0;
  }

  .download-features {
    grid-template-columns: 1fr;
  }

  .download-feature--tall,
  .download-feature--metric,
  .download-feature--signature,
  .download-feature--support,
  .download-feature--wide,
  .download-feature--activate {
    grid-column: auto;
    grid-row: auto;
  }

  .download-feature {
    padding: 18px;
  }

  .download-feature--wide {
    flex-direction: column;
    align-items: flex-start;
  }

  .feature-visual--download {
    min-height: 200px;
    margin-left: -18px;
    margin-right: -18px;
  }

  .plan-visual {
    width: 100%;
    max-width: 260px;
    height: 150px;
    margin-top: 12px;
    align-self: center;
  }

  .signature-visual,
  .activate-visual {
    min-height: 130px;
  }

  .download-option {
    padding: 22px;
  }

  .download-step {
    padding: 18px;
  }

  .download-cta {
    padding: 30px 20px;
    border-radius: 20px;
  }

  .download-cta__actions {
    flex-direction: column;
  }

  .download-cta__actions .download-btn {
    width: 100%;
  }
}
</style>
