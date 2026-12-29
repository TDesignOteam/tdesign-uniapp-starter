// TDesign 规范断言表：全部来自最新正本 packages/uniapp-components 的
// common/style/_variables.less、theme/index-light.css 与各组件 *.less 的设计令牌。
// want 用 less 里的原始写法（rpx / hex / rgba / 关键字），由 checkSpec 归一化成 computedStyle 口径。
export const DESIGN_SOURCE = {
  variables: 'packages/uniapp-components/common/style/_variables.less',
  theme: 'packages/uniapp-components/common/style/theme/index-light.css',
  components: 'packages/uniapp-components/<component>/<component>.less',
};

export const SPEC = [
  // ---- 全局色彩 / 圆角 ----
  // 官方 live demo 页面为白底通栏；总览基线页仍用灰底白卡片，故标记 optional 仅在逐页模式校验
  { id: 'page.bg', sel: '.page', prop: 'background-color', want: '#ffffff', token: '官方 demo 页面白底', optional: true },

  // ---- Button ----
  { id: 'button.height', sel: '.t-button--size-medium.t-button--rectangle', prop: 'height', want: '80rpx', token: '@button-medium-height' },
  { id: 'button.radius', sel: '.t-button--size-medium.t-button--rectangle', prop: 'border-radius', want: '12rpx', token: '@button-border-radius = @radius-default' },
  { id: 'button.padding', sel: '.t-button--size-medium.t-button--rectangle', prop: 'padding-left', want: '32rpx', token: '@button-medium-padding-horizontal' },
  { id: 'button.default-bg', sel: '.t-button--state-default-base', prop: 'background-color', want: '#e8e8e8', token: '@button-default-bg-color = @bg-color-component' },
  { id: 'button.primary-bg', sel: '.t-button--state-primary-base', prop: 'background-color', want: '#0052d9', token: '@brand-color' },
  { id: 'button.font', sel: '.t-button__text--size-medium', prop: 'font-size', want: '32rpx', token: '@button-medium-font = @font-mark-large' },

  // ---- Tag ----
  // ---- Button 官方 button.less 状态矩阵之外的新增断言 ----
  { id: 'button.light-bg', sel: '.t-button--state-light-base', prop: 'background-color', want: '#f2f3ff', token: '@button-light-bg-color = @brand-color-light' },
  { id: 'button.danger-bg', sel: '.t-button--state-danger-base:not(.t-button--ghost)', prop: 'background-color', want: '#d54941', token: '@button-danger-bg-color = @error-color' },
  { id: 'button.primary-outline-color', sel: '.t-button--state-primary-outline', prop: 'color', want: '#0052d9', token: '@button-primary-outline-color = @brand-color' },
  { id: 'button.danger-outline-color', sel: '.t-button--state-danger-outline', prop: 'color', want: '#d54941', token: '@button-danger-outline-color = @error-color' },
  { id: 'button.primary-text-color', sel: '.t-button--state-primary-text', prop: 'color', want: '#0052d9', token: '@button-primary-text-color = @brand-color' },
  { id: 'button.primary-disabled-bg', sel: '.t-button--state-primary-base-disabled', prop: 'background-color', want: '#b5c7ff', token: '@button-primary-disabled-bg = @brand-color-disabled' },
  { id: 'button.default-disabled-bg', sel: '.t-button--state-default-base-disabled', prop: 'background-color', want: '#eeeeee', token: '@button-default-disabled-bg = @bg-color-component-disabled' },
  { id: 'button.ghost-primary-border', sel: '.t-button--ghost-primary', prop: 'border-top-color', want: '#0052d9', token: '@button-ghost-primary-border-color = @brand-color' },
  { id: 'button.large-height', sel: '.t-button--size-large', prop: 'height', want: '96rpx', token: '@button-large-height' },
  { id: 'button.small-height', sel: '.t-button--size-small', prop: 'height', want: '64rpx', token: '@button-small-height' },
  { id: 'button.extra-small-height', sel: '.t-button--size-extra-small', prop: 'height', want: '56rpx', token: '@button-extra-small-height' },
  { id: 'button.round-radius', sel: '.t-button--round-size-large', prop: 'border-radius', want: '48rpx', token: '@button-large-height / 2' },
  { id: 'button.square-width', sel: '.t-button--square-size-large', prop: 'width', want: '96rpx', token: '@button-large-height' },
  { id: 'button.icon-size', sel: '.t-button__icon--size-large', prop: 'font-size', want: '48rpx', token: '@button-large-icon-size' },
  { id: 'button.font-weight', sel: '.t-button__text', prop: 'font-weight', want: '600', token: '@font-mark-large 字重 600' },
  { id: 'button.outline-border-width', sel: '.t-button--state-primary-outline', prop: 'border-top-width', want: '2rpx', token: '@button-border-width（App 端以 border-width 代替 ::after）' },

  { id: 'tag.radius', sel: '.t-tag--square', prop: 'border-radius', want: '6rpx', token: '@tag-square-border-radius = @radius-small' },
  { id: 'tag.padding', sel: '.t-tag', prop: 'padding-left', want: '14rpx', token: '@tag-medium-padding' },
  { id: 'tag.font', sel: '.t-tag__text', prop: 'font-size', want: '24rpx', token: '@tag-medium-font = @font-body-small' },
  { id: 'tag.primary-bg', sel: '.t-tag--dark.t-tag--primary', prop: 'background-color', want: '#0052d9', token: '@tag-primary-color = @brand-color' },
  { id: 'tree-select.nav', sel: '.t-tree-select__nav', prop: 'width', want: '206rpx', token: 'tree-select.less 左栏宽', optional: true },
  { id: 'indexes-anchor.label', sel: '.t-indexes-anchor__label', prop: 'font-size', want: '28rpx', token: 'indexes-anchor.less 锚点字号', optional: true },
  { id: 'qrcode.radius', sel: '.t-qrcode', prop: 'border-radius', want: '12rpx', token: '@qrcode-border-radius', optional: true },
  { id: 'indexes.item', sel: '.t-indexes__item', prop: 'width', want: '40rpx', token: '@indexes-sidebar-item-size', optional: true },
  { id: 'form-item.label', sel: '.t-form-item__label-text', prop: 'font-size', want: '28rpx', token: '@input-label-text-font', optional: true },
  { id: 'picker.header', sel: '.t-picker__header', prop: 'height', want: '96rpx', token: 'picker.less header 高度', optional: true, informational: true },
  { id: 'calendar.radius', sel: '.t-calendar', prop: 'border-radius', want: '24rpx', token: '@calendar-radius', optional: true },
  { id: 'message.content', sel: '.t-message__content', prop: 'font-size', want: '28rpx', token: 'message.less 内容字号', optional: true },
  { id: 'comment.content', sel: '.t-comment__content', prop: 'font-size', want: '28rpx', token: '@comment-content-font = @font-body-medium', optional: true },
  { id: 'dropdown.bar', sel: '.t-dropdown-menu__bar', prop: 'height', want: '96rpx', token: '@dropdown-menu-height', optional: true },
  { id: 'side-bar.width', sel: '.t-side-bar__list', prop: 'width', want: '206rpx', token: '@side-bar-width', optional: true },
  { id: 'tabs.wrapper', sel: '.t-tabs__wrapper', prop: 'height', want: '96rpx', token: '@tab-item-height', optional: true },
  { id: 'tabs.item-text', sel: '.t-tabs__item-text', prop: 'font-size', want: '28rpx', token: '@tab-font = @font-body-medium', optional: true },
  { id: 'tabs.track', sel: '.t-tabs__track', prop: 'height', want: '6rpx', token: '@tab-track-thickness', optional: true },
  { id: 'search.height', sel: '.t-search__input-box', prop: 'height', want: '80rpx', token: '@search-height', optional: true },
  { id: 'input.control', sel: '.t-input__control', prop: 'font-size', want: '32rpx', token: '@input-placeholder-text-font = @font-body-large', optional: true },
  { id: 'textarea.control', sel: '.t-textarea__control', prop: 'font-size', want: '32rpx', token: '@textarea-text-font = @font-body-large', optional: true },
  { id: 'swiper.radius', sel: '.t-swiper', prop: 'border-radius', want: '18rpx', token: '@swiper-radius = @radius-large', optional: true },
  { id: 'draggable.relative', sel: '.t-draggable:not(.t-draggable--fab)', prop: 'position', want: 'relative', token: 'draggable.less position: relative', optional: true },
  { id: 'slider.bar', sel: '.t-slider__bar', prop: 'height', want: '8rpx', token: '@slider-bar-height', optional: true },
  { id: 'slider.dot', sel: '.t-slider__dot', prop: 'width', want: '40rpx', token: '@slider-dot-size', optional: true },
  { id: 'pull.text', sel: '.t-pull-down-refresh__text', prop: 'font-size', want: '24rpx', token: 'pull-down-refresh.less &__text', optional: true },
  { id: 'count-down.text', sel: '.t-count-down__text--medium', prop: 'font-size', want: '28rpx', token: '@countdown-medium-default-font-size = @font-size-m', optional: true },
  { id: 'notice-bar.content', sel: '.t-notice-bar__content', prop: 'font-size', want: '28rpx', token: '@notice-bar-font = @font-body-medium', optional: true },
  { id: 'avatar.medium', sel: '.t-avatar--medium', prop: 'width', want: '96rpx', token: '@avatar-medium-width', optional: true },
  { id: 'swipe-cell.action', sel: '.t-swipe-cell__action--danger', prop: 'background-color', want: '#d54941', token: 'swipe-cell.less 危险操作色', optional: true, informational: true },
  { id: 'drawer.width', sel: '.t-drawer', prop: 'width', want: '560rpx', token: '@drawer-width', optional: true },
  { id: 'skeleton.col', sel: '.t-skeleton__col', prop: 'height', want: '32rpx', token: '@skeleton-text-height', optional: true },
  { id: 'popover.dark', sel: '.t-popover__content--dark', prop: 'background-color', want: 'rgba(0,0,0,0.9)', token: '@popover-dark-bg-color = @font-gray-1', optional: true, informational: true },
  { id: 'grid.icon-size', sel: '.t-grid-item__icon', prop: 'width', want: '48rpx', token: '@grid-item-icon-size', optional: true },
  { id: 'grid.text', sel: '.t-grid-item__text', prop: 'font-size', want: '28rpx', token: '@grid-item-text-font = @font-body-medium', optional: true },
  { id: 'steps.circle-size', sel: '.t-steps-item__circle', prop: 'width', want: '44rpx', token: '@step-item-circle-size', optional: true },
  { id: 'steps.circle-process', sel: '.t-steps-item__circle--process', prop: 'background-color', want: '#0052d9', token: '@step-item-process-circle-bg = @brand-color', optional: true },
  { id: 'steps.dot-size', sel: '.t-steps-item__dot', prop: 'width', want: '16rpx', token: '@step-item-dot-size', optional: true },
  { id: 'checkbox.icon-size', sel: '.t-checkbox__icon', prop: 'width', want: '48rpx', token: '@checkbox-icon-size', optional: true },
  { id: 'checkbox.title', sel: '.t-checkbox__title', prop: 'font-size', want: '32rpx', token: '@checkbox-title-font = @font-body-large', optional: true },
  { id: 'radio.title', sel: '.t-radio__title', prop: 'font-size', want: '32rpx', token: '@radio-label-font = @font-body-large', optional: true },
  { id: 'rate.text', sel: '.t-rate__text', prop: 'font-size', want: '28rpx', token: '@rate-text-font-size = @font-size-m', optional: true },
  { id: 'rate.selected-color', sel: '.t-rate__icon--selected', prop: 'color', want: '#ed7b2f', token: '@rate-selected-color / color 默认 #ED7B2F', optional: true },
  { id: 'rate.unselected-color', sel: '.t-rate__icon--unselected', prop: 'color', want: '#dddddd', token: '@rate-unselected-color = @component-border = @gray-color-4', optional: true },
  { id: 'fab.button-size', sel: '.t-fab__button', prop: 'width', want: '96rpx', token: 'fab.less 基础悬浮按钮（t-button circle large）', optional: true },
  { id: 'fab.fixed', sel: '.t-fab', prop: 'position', want: 'fixed', token: 'fab.less .@{prefix}-fab { position: fixed }', optional: true },
  { id: 'action-sheet.radius', sel: '.t-action-sheet', prop: 'border-top-left-radius', want: '24rpx', token: '@action-sheet-border-radius = @radius-extraLarge', optional: true, informational: true },
  { id: 'action-sheet.description', sel: '.t-action-sheet__description', prop: 'font-size', want: '28rpx', token: '@action-sheet-description-font = @font-body-medium', optional: true, informational: true },
  { id: 'back-top.round-size', sel: '.t-back-top--round', prop: 'width', want: '96rpx', token: '@back-top-round-width', optional: true, informational: true },
  { id: 'back-top.half-round-size', sel: '.t-back-top--half-round', prop: 'width', want: '120rpx', token: '@back-top-half-round-width', optional: true, informational: true },
  { id: 'back-top.dark-bg', sel: '.t-back-top--round-dark', prop: 'background-color', want: '#242424', token: '@back-top-round-dark-bg-color = @gray-color-13', optional: true, informational: true },
  { id: 'back-top.text', sel: '.t-back-top__text--round', prop: 'font-size', want: '20rpx', token: '@back-top-text-font-size = @font-size', optional: true, informational: true },
  { id: 'stepper.medium-height', sel: '.t-stepper--medium', prop: 'height', want: '48rpx', token: '@stepper-medium-height', optional: true },
  { id: 'stepper.input-width', sel: '.t-stepper__input--medium', prop: 'width', want: '76rpx', token: '@stepper-medium-input-width', optional: true },
  { id: 'stepper.icon-size', sel: '.t-stepper__icon--medium', prop: 'width', want: '48rpx', token: 'stepper.less &__icon--medium', optional: true },
  { id: 'stepper.filled-bg', sel: '.t-stepper__minus--filled', prop: 'background-color', want: '#f3f3f3', token: '@bg-color-secondarycontainer = @gray-color-1', optional: true },
  { id: 'stepper.outline-border', sel: '.t-stepper__plus--outline', prop: 'border-top-width', want: '2rpx', token: '@stepper-border-width', optional: true },
  { id: 'toast.bg', sel: '.t-toast', prop: 'background-color', want: 'rgba(0,0,0,0.6)', token: '@toast-bg-color = @mask-active', optional: true, informational: true },
  { id: 'toast.radius', sel: '.t-toast', prop: 'border-radius', want: '12rpx', token: '@toast-radius = @radius-default', optional: true, informational: true },
  { id: 'toast.max-width', sel: '.t-toast', prop: 'max-width', want: '370rpx', token: '@toast-max-width', optional: true, informational: true },
  { id: 'toast.text', sel: '.t-toast__text', prop: 'font-size', want: '28rpx', token: '@font-body-medium', optional: true, informational: true },
  { id: 'toast.column-padding', sel: '.t-toast--column', prop: 'padding-left', want: '48rpx', token: 'toast.less &--column padding: 48rpx', optional: true, informational: true },
  { id: 'popup.bg', sel: '.t-popup', prop: 'background-color', want: '#ffffff', token: '@popup-bg-color = @bg-color-container', optional: true, informational: true },
  { id: 'popup.radius', sel: '.t-popup--top', prop: 'border-bottom-left-radius', want: '24rpx', token: '@popup-border-radius = @radius-extraLarge', optional: true, informational: true },
  { id: 'popup.z-index', sel: '.t-popup', prop: 'z-index', want: '11500', token: 'popup.less z-index: 11500', optional: true, informational: true },
  { id: 'popup.transition', sel: '.t-popup', prop: 'transition-duration', want: '0.24s', token: 'popup props.duration 默认 240', optional: true, informational: true },
  { id: 'tag.default-text', sel: '.t-tag__text--state-light-outline-default', prop: 'color', want: 'rgba(0,0,0,0.9)', token: 'tag.less &--light-outline&--default { color: @tag-default-font-color = @text-color-primary }' },
  { id: 'tag.outline-border', sel: '.t-tag--outline.t-tag--danger', prop: 'border-top-color', want: '#d54941', token: '@tag-danger-color = @error-color' },

  // ---- Badge ----
  { id: 'badge.bg', sel: '.t-badge__inner', prop: 'background-color', want: '#d54941', token: '@badge-color = @error-color' },
  { id: 'badge.height', sel: '.t-badge__inner--count.t-badge__inner--size-medium', prop: 'height', want: '32rpx', token: '@badge-basic-height' },
  { id: 'badge.text', sel: '.t-badge__text', prop: 'font-size', want: '20rpx', token: '@badge-font = @font-mark-extraSmall' },
  { id: 'badge.inner-in-root', sel: '.t-badge__inner', prop: 'right', want: '0px', token: 'badge.less 官方 left:100% + translate(-50%,-50%) 的蒸汽模式等价定位：徽标不越出 root，避免 view 默认 overflow:hidden 裁成 1/4 圆' },
  { id: 'badge.root-padding', sel: '.t-badge', prop: 'padding-top', want: '16rpx', token: '@badge-basic-height / 2：root 预留半个徽标使中心恰好落在内容右上角' },

  // ---- Divider ----
  // ---- 第 2 档：badge / footer / empty / result / col 官方令牌 ----
  { id: 'badge.dot-size', sel: '.t-badge__inner--dot', prop: 'height', want: '16rpx', token: '@badge-dot-size' },
  { id: 'badge.large-height', sel: '.t-badge__inner--size-large', prop: 'height', want: '40rpx', token: '@badge-large-height' },
  { id: 'badge.large-font', sel: '.t-badge__text--size-large', prop: 'font-size', want: '24rpx', token: '@badge-large-font = @font-mark-small' },
  { id: 'badge.circle-radius', sel: '.t-badge__inner--shape-circle.t-badge__inner--size-medium:not(.t-badge__inner--dot)', prop: 'border-radius', want: '16rpx', token: 'calc(@badge-basic-height / 2)' },
  { id: 'badge.content-text-font', sel: '.t-badge__content-text', prop: 'font-size', want: '32rpx', token: '@badge-content-text-font = @font-body-large' },
  { id: 'badge.text-weight', sel: '.t-badge__text', prop: 'font-weight', want: '600', token: '@badge-font = @font-mark-extraSmall' },
  { id: 'footer.divider-color', sel: '.t-footer__divider', prop: 'color', want: 'rgba(0,0,0,0.4)', token: '@footer-link-dividing-line-color = @text-color-placeholder' },
  { id: 'footer.divider-padding', sel: '.t-footer__divider', prop: 'padding-left', want: '24rpx', token: '@footer-link-dividing-line-padding = @spacer-1' },
  { id: 'footer.logo-icon', sel: '.t-footer__logo-icon', prop: 'width', want: '48rpx', token: '@footer-logo-icon-width' },
  { id: 'empty.image-size', sel: '.t-empty__image', prop: 'width', want: '192rpx', token: '@empty-icon-size（图片占位同尺寸）' },
  { id: 'result.image-size', sel: '.t-result__image', prop: 'width', want: '160rpx', token: '@result-icon-size（图片占位同尺寸）' },
  { id: 'result.warning-icon', sel: '.t-result__icon--warning', prop: 'color', want: '#e37318', token: '@result-icon-warning-color = @warning-color' },
  { id: 'result.error-icon', sel: '.t-result__icon--error', prop: 'color', want: '#d54941', token: '@result-icon-error-color = @error-color' },
  { id: 'col.width', sel: '.t-col', prop: 'width', want: '33%', token: 'span/24（百分比宽度由 inline style 决定，此项仅占位）', optional: true, informational: true },

  // ---- link / tag 官方矩阵 ----
  { id: 'link.small-font', sel: '.t-link__content--small', prop: 'font-size', want: '24rpx', token: '@link-content-small-font = @font-body-small' },
  { id: 'link.large-font', sel: '.t-link__content--large', prop: 'font-size', want: '32rpx', token: '@link-content-large-font = @font-body-large' },
  { id: 'link.success-color', sel: '.t-link__text--success', prop: 'color', want: '#2ba471', token: '@link-success-color = @success-color' },
  { id: 'link.disabled-primary', sel: '.t-link__text--primary + .t-link__text', prop: 'font-size', want: '28rpx', token: '占位：禁用态颜色由 state 类覆盖', optional: true },
  { id: 'tag.light-primary-bg', sel: '.t-tag--state-light-primary', prop: 'background-color', want: '#f2f3ff', token: '@tag-primary-light-color = @brand-color-light' },
  { id: 'tag.dark-success-bg', sel: '.t-tag--state-dark-success', prop: 'background-color', want: '#2ba471', token: '@tag-success-color = @success-color' },
  { id: 'tag.extra-large-padding', sel: '.t-tag--extra-large', prop: 'padding-left', want: '30rpx', token: '@tag-extra-large-padding' },
  { id: 'tag.round-radius', sel: '.t-tag--round', prop: 'border-radius', want: '999px', token: '@tag-round-border-radius = @radius-round' },

  // ---- loading / progress 官方形态 ----
  { id: 'loading.spinner-color', sel: '.t-loading:not(.t-button__loading) .t-loading__indicator--circular', prop: 'color', want: '#0052d9', token: 'loading.less &__spinner { color: @loading-color }' },
  { id: 'loading.spinner-bar', sel: '.t-loading__dot--spinner', prop: 'background-color', want: '#0052d9', token: '@loading-color' },
  { id: 'loading.dot', sel: '.t-loading__dot--dots-0', prop: 'background-color', want: '#0052d9', token: '@loading-color' },
  { id: 'loading.vertical-text', sel: '.t-loading__text--vertical', prop: 'font-size', want: '24rpx', token: '@loading-text-font = @font-body-small' },
  { id: 'progress.circle-width', sel: '.t-progress__circle--default', prop: 'width', want: '224rpx', token: '@progress-circle-width' },
  { id: 'progress.micro-width', sel: '.t-progress__circle--micro', prop: 'width', want: '96rpx', token: '@progress-circle-icon-size（micro 降级）' },
  { id: 'progress.circle-label-font', sel: '.t-progress__circle-label', prop: 'font-size', want: '40rpx', token: '@progress-circle-label-font = @font-title-extraLarge' },
  { id: 'progress.success-bar', sel: '.t-progress__bar--state-success', prop: 'background-color', want: '#2ba471', token: '@progress-inner-bg-color-success = @success-color' },
  { id: 'progress.active-bar', sel: '.t-progress__bar--state-active', prop: 'background-color', want: '#366ef4', token: '@progress-inner-bg-color-active' },
  { id: 'progress.info-font', sel: '.t-progress__info', prop: 'font-size', want: '24rpx', token: '@font-body-small' },

  // ---- icon 官方字体 ----
  { id: 'icon.size', sel: '.t-icon', prop: 'width', want: '48rpx', token: '@icon size 48rpx（组件内嵌图标尺寸不同，仅信息项）', optional: true, informational: true },
  { id: 'icon.font-family', sel: '.t-icon-base', prop: 'font-family', want: 't', token: 'icon.less font-family: @prefix' },
  { id: 'icon.image', sel: '.t-icon__image', prop: 'width', want: '100%', token: 'icon.less &__image width: 100%', optional: true, informational: true },

  // ---- segmented 官方 segmented.less 令牌 ----
  { id: 'segmented.bg', sel: '.t-segmented', prop: 'background-color', want: '#eeeeee', token: '@segmented-bg-color = @bg-color-component-disabled' },
  { id: 'segmented.radius', sel: '.t-segmented', prop: 'border-radius', want: '8rpx', token: 'calc(@spacer / 2)' },
  { id: 'segmented.thumb-bg', sel: '.t-segmented__thumb', prop: 'background-color', want: '#ffffff', token: '@segmented-item-active-bg = @bg-color-container' },
  { id: 'segmented.item-font', sel: '.t-segmented__item-label', prop: 'font-size', want: '28rpx', token: '@segmented-item-label-font = @font-body-medium' },
  { id: 'segmented.active-color', sel: '.t-segmented__item-label--active', prop: 'color', want: '#0052d9', token: '@segmented-item-active-color = @brand-color' },
  { id: 'segmented.disabled-color', sel: '.t-segmented__item-label--disabled', prop: 'color', want: 'rgba(0,0,0,0.26)', token: '@segmented-item-disabled-color = @text-color-disabled' },

  // ---- Web 端官方动画/过渡能力（条件编译 #ifdef WEB） ----
  { id: 'anim.loading.circular', sel: '.t-loading__indicator--circular', prop: 'animation-name', want: 't-rotate', match: 'prefix', token: 'loading.less animation: rotate 0.8s linear infinite' },
  { id: 'anim.loading.duration', sel: '.t-loading__indicator--circular', prop: 'animation-duration', want: '0.8s', token: 'loading.less 0.8s' },
  { id: 'anim.loading.dots', sel: '.t-loading__dot--dots-0', prop: 'animation-name', want: 't-dotting', match: 'prefix', token: 'loading.less @keyframes dotting' },
  { id: 'anim.progress.active', sel: '.t-progress__bar--state-active', prop: 'animation-name', want: 't-progress-active-animation', match: 'prefix', token: 'progress.less @keyframes progress-active-animation' },
  { id: 'anim.progress.transition', sel: '.t-progress__bar', prop: 'transition-duration', want: '0.2s', token: '@progress-inner-transition' },
  { id: 'anim.button.transition', sel: '.t-button', prop: 'transition-duration', want: '0.3s', token: 'button.less transition: all 0.3s' },
  { id: 'anim.segmented.transition', sel: '.t-segmented__thumb', prop: 'transition-duration', want: '0.2s', token: '@segmented-transition' },
  { id: 'anim.switch.transition', sel: '.t-switch', prop: 'transition-duration', want: '0.3s', token: 'switch.less transition: all 0.3s ease' },

  // ---- button 官方激活态（hover）色 ----
  { id: 'button.hover-primary', sel: '.t-button--hover-primary-base', prop: 'background-color', want: '#003cab', token: '@button-primary-active-bg-color = @brand-color-active' },
  { id: 'button.hover-default', sel: '.t-button--hover-default-base', prop: 'background-color', want: '#a6a6a6', token: '@button-default-active-bg-color = @bg-color-component-active', optional: true },

  // ---- switch 官方 label 令牌 ----
  { id: 'switch.label-color', sel: '.t-switch__label:not(.t-switch__label--checked)', prop: 'color', want: '#dddddd', token: '@switch-label-color = @bg-color-secondarycontainer-active' },
  { id: 'switch.label-checked', sel: '.t-switch__label--checked', prop: 'color', want: '#0052d9', token: '@switch-label-checked-color = @switch-checked-color' },
  { id: 'switch.label-small', sel: '.t-switch__label--size-small', prop: 'font-size', want: '24rpx', token: '@switch-label-small-font-size' },
  { id: 'switch.label-large', sel: '.t-switch__label--size-large', prop: 'font-size', want: '32rpx', token: '@switch-label-large-font-size' },

  // ---- transition 官方四态 ----
  { id: 'transition.enter-to-opacity', sel: '.t-transition-enter-to', prop: 'opacity', want: '1', token: 'transition.less .t-transition-enter-to' },
  { id: 'transition.leave-to-opacity', sel: '.t-transition-leave-to', prop: 'opacity', want: '0', token: 'transition.less .t-transition-leave-to' },
  { id: 'transition.duration', sel: '.t-transition', prop: 'transition-duration', want: '1s', token: 'transition.less transition: opacity 1s' },

  // ---- 组件内嵌官方 t-icon 字体图标 ----
  { id: 'icons.button.font', sel: '.t-button__icon .t-icon-base', prop: 'font-family', want: 't', token: 'button.vue <t-icon :name="innerIcon.name"> → t.ttf 字体' },
  { id: 'icons.empty.size', sel: '.t-empty__icon .t-icon-base', prop: 'font-size', want: '192rpx', token: '@empty-icon-size' },
  { id: 'icons.link.prefix', sel: '.t-link__prefix-icon .t-icon-base', prop: 'font-family', want: 't', token: 'link.vue <t-icon :name="iPrefixIcon.name">' },
  { id: 'icons.tag.close', sel: '.t-tag__close-icon .t-icon-base', prop: 'font-family', want: 't', token: 'tag.vue <t-icon name="close">' },
  { id: 'icons.check-tag.close', sel: '.t-check-tag__close-icon .t-icon-base', prop: 'font-family', want: 't', token: 'check-tag.vue <t-icon name="close">', optional: true },

  // ---- loading 官方 12 根放射条 / steps(12) ----
  { id: 'loading.bar-first-opacity', sel: '.t-loading__dot-0', prop: 'opacity', want: '0.083', token: 'loading.less .generate(12) opacity: (1/12)*(i-1)' },
  { id: 'loading.bar-last-opacity', sel: '.t-loading__dot-11', prop: 'opacity', want: '1', token: 'loading.less .generate(12)' },
  { id: 'anim.loading.spinner-steps', sel: '.t-loading__spinner--spinner', prop: 'animation-timing-function', want: 'steps(12)', token: 'loading.less &--spinner animation-timing-function: steps(12)' },
  { id: 'anim.loading.circular', sel: '.t-loading__spinner--circular', prop: 'animation-name', want: 't-rotate', match: 'prefix', token: 'loading.less &__spinner animation: rotate .8s linear infinite' },

  // ---- button 内嵌官方 t-loading ----
  { id: 'icons.button.loading', sel: '.t-button__loading .t-loading__spinner--circular', prop: 'animation-name', want: 't-rotate', match: 'prefix', token: 'button.vue <t-loading theme="circular" inherit-color>' },
  { id: 'icons.button.loading-bars', sel: '.t-button__loading .t-loading__dot-11', prop: 'opacity', want: '1', token: 'loading.less .generate(12)' },

  { id: 'divider.line', sel: '.t-divider__line', prop: 'background-color', want: '#e8e8e8', token: '@divider-color = @bg-color-component' },
  { id: 'divider.height', sel: '.t-divider__line', prop: 'height', want: '2rpx', token: '@divider-border-width' },
  { id: 'divider.content-font', sel: '.t-divider__content', prop: 'font-size', want: '24rpx', token: '@divider-content-font = @font-body-small' },
  { id: 'divider.content-color', sel: '.t-divider__content', prop: 'color', want: 'rgba(0,0,0,0.4)', token: '@divider-content-color = @text-color-placeholder' },

  // ---- Cell ----
  // ---- Divider 官方 divider.less 令牌 ----
  { id: 'divider.horizontal-margin', sel: '.t-divider--horizontal', prop: 'margin-top', want: '20rpx', token: '@divider-horizontal-margin' },
  { id: 'divider.vertical-height', sel: '.t-divider--vertical', prop: 'height', want: '28rpx', token: '.t-divider--vertical height' },
  { id: 'divider.vertical-margin', sel: '.t-divider--vertical', prop: 'margin-left', want: '16rpx', token: '@divider-vertical-margin = @spacer' },
  { id: 'divider.short-line', sel: '.t-divider__line--short', prop: 'max-width', want: '60rpx', token: 'left/right 短线 max-width 60rpx' },
  { id: 'divider.content-margin', sel: '.t-divider__content', prop: 'margin-left', want: '24rpx', token: '@divider-content-margin = @spacer-1' },
  { id: 'divider.dashed-style', sel: '.t-divider__line--dashed', prop: 'border-top-style', want: 'dashed', token: '@divider-content-line-style / &--dashed' },

  { id: 'cell.padding', sel: '.t-cell', prop: 'padding-left', want: '32rpx', token: '@cell-horizontal-padding' },
  { id: 'cell.vertical-padding', sel: '.t-cell', prop: 'padding-top', want: '32rpx', token: '@cell-vertical-padding' },
  { id: 'cell.title-font', sel: '.t-cell__title', prop: 'font-size', want: '32rpx', token: '@cell-title-font = @font-body-large' },
  { id: 'cell.note-color', sel: '.t-cell__note', prop: 'color', want: 'rgba(0,0,0,0.4)', token: '@cell-note-color = @text-color-placeholder' },
  { id: 'cell.border', sel: '.t-cell--bordered', prop: 'border-bottom-color', want: '#e8e8e8', token: '@cell-border-color = @component-stroke' },
  // 官方 #4771：条件相邻间距（蒸汽模式下用 computed 修饰类等价实现）
  { id: 'cell.left-spacer', sel: '.t-cell__left--spaced', prop: 'margin-right', want: '24rpx', token: '@spacer-1', optional: true },
  { id: 'cell.note-spacer', sel: '.t-cell__note--spaced', prop: 'margin-left', want: '32rpx', token: '@spacer-2' },
  { id: 'cell.right-tight', sel: '.t-cell__right--tight', prop: 'margin-left', want: '8rpx', token: 'calc(@spacer / 2)' },
  { id: 'cell.right-spaced', sel: '.t-cell__right--spaced', prop: 'margin-left', want: '32rpx', token: '@spacer-2' },

  // ---- Switch ----
  { id: 'switch.width', sel: '.t-switch--size-medium', prop: 'width', want: '90rpx', token: '@switch-width' },
  { id: 'switch.height', sel: '.t-switch--size-medium', prop: 'height', want: '56rpx', token: '@switch-height' },
  { id: 'switch.unchecked-bg', sel: '.t-switch:not(.t-switch--checked)', prop: 'background-color', want: '#dddddd', token: '@switch-unchecked-color = @bg-color-secondarycontainer-active' },
  { id: 'switch.checked-bg', sel: '.t-switch--checked', prop: 'background-color', want: '#0052d9', token: '@switch-checked-color = @brand-color' },
  { id: 'switch.thumb', sel: '.t-switch__thumb', prop: 'width', want: '44rpx', token: '@switch-dot-size' },
  { id: 'switch.padding', sel: '.t-switch', prop: 'padding-left', want: '6rpx', token: '@switch-dot-horizontal-margin' },

  // ---- Progress ----
  // ---- 第 3 档：switch 官方 switch.less 尺寸/文字/状态令牌 ----
  { id: 'switch.small-width', sel: '.t-switch--size-small', prop: 'width', want: '78rpx', token: '@switch-small-width' },
  { id: 'switch.small-height', sel: '.t-switch--size-small', prop: 'height', want: '48rpx', token: '@switch-small-height' },
  { id: 'switch.large-width', sel: '.t-switch--size-large', prop: 'width', want: '104rpx', token: '@switch-large-width' },
  { id: 'switch.large-height', sel: '.t-switch--size-large', prop: 'height', want: '64rpx', token: '@switch-large-height' },
  { id: 'switch.dot-small', sel: '.t-switch__thumb--size-small', prop: 'width', want: '36rpx', token: '@switch-dot-small-size' },
  { id: 'switch.dot-large', sel: '.t-switch__thumb--size-large', prop: 'width', want: '52rpx', token: '@switch-dot-large-size' },
  { id: 'switch.label-font', sel: '.t-switch__label--size-medium', prop: 'font-size', want: '28rpx', token: '@switch-label-font-size' },
  { id: 'switch.label-checked-color', sel: '.t-switch__label--checked', prop: 'color', want: '#0052d9', token: '@switch-label-checked-color = @switch-checked-color' },
  { id: 'switch.loading-color', sel: '.t-switch__loading', prop: 'border-top-color', want: '#0052d9', token: '@switch-loading-color = @brand-color' },
  { id: 'check-tag.round-radius', sel: '.t-check-tag--round', prop: 'border-radius', want: '999px', token: '@radius-round' },
  { id: 'cell-group.dark-bg', sel: '.t-cell-group--dark', prop: 'background-color', want: '#4b4b4b', token: 'cell-group theme=dark' },

  { id: 'progress.track-bg', sel: '.t-progress__track--line', prop: 'background-color', want: '#e8e8e8', token: '@progress-track-bg-color = @bg-color-component' },
  { id: 'progress.track-height', sel: '.t-progress__track--line', prop: 'height', want: '12rpx', token: '@progress-line-stroke-width' },
  { id: 'progress.bar', sel: '.t-progress__bar', prop: 'background-color', want: '#0052d9', token: '@progress-inner-bg-color = @brand-color' },
  { id: 'progress.plump-height', sel: '.t-progress__track--plump', prop: 'height', want: '40rpx', token: '@progress-stroke-plump-width' },

  // ---- Link ----
  { id: 'link.font', sel: '.t-link__content--medium', prop: 'font-size', want: '28rpx', token: '@link-content-medium-font = @font-body-medium' },
  { id: 'link.default-color', sel: '.t-link__text--default', prop: 'color', want: 'rgba(0,0,0,0.9)', token: '@link-default-color = @text-color-primary' },
  { id: 'link.primary-color', sel: '.t-link__text--primary', prop: 'color', want: '#0052d9', token: '@link-primary-color = @brand-color' },

  // ---- Loading ----
  { id: 'loading.text-font', sel: '.t-loading__text', prop: 'font-size', want: '24rpx', token: '@loading-text-font = @font-body-small' },
  { id: 'loading.text-color', sel: '.t-loading__text', prop: 'color', want: 'rgba(0,0,0,0.9)', token: '@loading-text-color = @text-color-primary' },
  { id: 'loading.indicator-color', sel: '.t-loading:not(.t-button__loading) .t-loading__indicator--circular', prop: 'color', want: '#0052d9', token: '@loading-color = @brand-color' },

  // ---- CheckTag（复用 tag 令牌） ----
  { id: 'check-tag.font', sel: '.t-check-tag__text', prop: 'font-size', want: '24rpx', token: '@tag-medium-font = @font-body-small' },
  { id: 'check-tag.radius', sel: '.t-check-tag', prop: 'border-radius', want: '6rpx', token: '@tag-square-border-radius = @radius-small' },
  { id: 'check-tag.bg', sel: '.t-check-tag--dark:not(.t-check-tag--checked)', prop: 'background-color', want: '#e8e8e8', token: '@tag-default-color = @bg-color-component' },

  // ---- Empty ----
  { id: 'empty.icon-size', sel: '.t-empty__icon', prop: 'font-size', want: '192rpx', token: '@empty-icon-size' },
  { id: 'empty.desc-font', sel: '.t-empty__description', prop: 'font-size', want: '28rpx', token: '@empty-description-font = @font-body-medium' },
  { id: 'empty.desc-color', sel: '.t-empty__description', prop: 'color', want: 'rgba(0,0,0,0.4)', token: '@empty-description-color = @text-color-placeholder' },

  // ---- Footer ----
  { id: 'footer.text-font', sel: '.t-footer__text', prop: 'font-size', want: '24rpx', token: '@footer-text-font = @font-body-small' },
  { id: 'footer.link-font', sel: '.t-footer__link', prop: 'font-size', want: '28rpx', token: '@footer-link-font = @font-body-medium' },
  { id: 'footer.link-color', sel: '.t-footer__link', prop: 'color', want: '#0052d9', token: '@footer-link-color = @brand-color' },
  { id: 'footer.logo-font', sel: '.t-footer__logo-title', prop: 'font-size', want: '32rpx', token: '@footer-logo-title-font = @font-title-medium' },

  // ---- Result ----
  { id: 'result.icon-size', sel: '.t-result__icon', prop: 'font-size', want: '160rpx', token: '@result-icon-size' },
  { id: 'result.title-font', sel: '.t-result__title', prop: 'font-size', want: '40rpx', token: '@result-title-font = @font-title-extraLarge' },
  { id: 'result.desc-color', sel: '.t-result__description', prop: 'color', want: 'rgba(0,0,0,0.6)', token: '@result-description-color = @text-color-secondary' },
  { id: 'result.success-icon', sel: '.t-result__icon--success', prop: 'color', want: '#2ba471', token: '@result-icon-success-color = @success-color' },

  // ---- Title / Text（paragraph.less typography 令牌） ----
  { id: 'title.h1', sel: '.t-title__text--h1', prop: 'font-size', want: '72rpx', token: '@typography-h1-font = @font-headline-large' },
  { id: 'text.font', sel: '.t-text', prop: 'font-size', want: '28rpx', token: '@typography-text-font = @font-body-medium' },
  { id: 'text.primary', sel: '.t-text--primary', prop: 'color', want: '#0052d9', token: '@typography-icon-color = @brand-color' },
  { id: 'text.mark', sel: '.t-text--mark', prop: 'background-color', want: '#fcdf47', token: '@typography-text-mark-color' },

  // ---- Overlay ----
  { id: 'overlay.note', sel: '.t-overlay', prop: 'opacity', want: '1', token: '@mask-active 由 backgroundColor 承载（此项仅占位）', optional: true },
];

// rpx → CSS px：HBuilderX Web VDOM 在 390px 视口按 750rpx 设计稿换算
export const RPX = 390 / 750;

export function normalizeWant(want) {
  if (/^\d+(\.\d+)?rpx$/.test(want)) return { kind: 'px', value: parseFloat(want) * RPX };
  if (/^\d+(\.\d+)?px$/.test(want)) return { kind: 'px', value: parseFloat(want) };
  if (/^#([0-9a-f]{3,8})$/i.test(want)) {
    let h = want.slice(1);
    if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join('');
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    const n = parseInt(h.slice(0, 6), 16);
    return { kind: 'color', value: `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})` };
  }
  if (/^rgba?\(/.test(want)) return { kind: 'color', value: want.replace(/\s+/g, '') };
  return { kind: 'raw', value: want };
}
export function normalizeGot(got) {
  if (got == null) return null;
  if (/px$/.test(got)) return { kind: 'px', value: parseFloat(got) };
  if (/^rgba?\(/.test(got)) {
    const m = got.match(/rgba?\(([^)]+)\)/);
    const p = m[1].split(',').map(x => x.trim());
    const a = p.length > 3 ? Math.round(parseFloat(p[3]) * 100) / 100 : 1;
    return { kind: 'color', value: `rgba(${p[0]},${p[1]},${p[2]},${a})` };
  }
  return { kind: 'raw', value: got.trim() };
}
export function compare(want, got, spec) {
  const w = normalizeWant(want), g = normalizeGot(got);
  const s = spec;
  if (!g) return { pass: false, reason: '元素不存在' };
  if (w.kind !== g.kind) return { pass: false, reason: '类型不一致' };
  if (w.kind === 'px') return { pass: Math.abs(w.value - g.value) <= 0.6, delta: Math.round((g.value - w.value) * 100) / 100 };
  if (s && s.match === 'prefix') return { pass: String(g.value).startsWith(String(w.value)) };
  return { pass: w.value === g.value };
}

// 生成在页面里批量取计算样式的表达式
export function specExpression() {
  const slim = SPEC.map(s => ({ id: s.id, sel: s.sel, prop: s.prop, want: s.want, token: s.token, optional: !!s.optional }));
  return `(() => {
    const specs = ${JSON.stringify(slim)};
    // 动画能力断言需要读真实 animation/transition 值：临时解除冻结，取完立即恢复
    const fz = document.querySelector('style[data-ui-freeze]');
    if (fz) fz.disabled = true;
    const out = specs.map(s => {
      const el = document.querySelector(s.sel);
      if (!el) return { id: s.id, got: null };
      return { id: s.id, got: getComputedStyle(el)[s.prop] };
    });
    if (fz) fz.disabled = false;
    return out;
  })()`;
}

export function checkSpec(values, opts = {}) {
  const byId = new Map(values.map(v => [v.id, v.got]));
  const out = [];
  for (const s of SPEC) {
    const got = byId.get(s.id);
    const c = compare(s.want, got, s);
    out.push({ id: s.id, selector: s.sel, property: s.prop, want: s.want, got, token: s.token, pass: c.pass, delta: c.delta, reason: c.reason, optional: !!s.optional, informational: !!s.informational });
  }
  // 全量基线（总览页）跳过页面专属断言；逐页 --partial 仍校验该页存在的所有项（含 optional）
  const effective = out.filter(x => !x.informational && (opts.onlyPresent ? x.got != null : !x.optional));
  return { checked: effective.length, passed: effective.filter(x => x.pass).length, failed: effective.filter(x => !x.pass), items: out };
}
