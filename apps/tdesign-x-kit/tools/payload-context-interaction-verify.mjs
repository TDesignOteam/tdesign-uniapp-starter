#!/usr/bin/env node
/** 官方 12-24 context 事件对齐的行为回归：demo 从 UTSJSONObject 取字段后状态回写不变。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('color-picker'), port: 9536, title: 'context 事件行为门禁', file: 'payload-context-interaction.json',
async fn({ evaluate, click, type, waitPage, check }) {
  const status = () => evaluate(`(document.querySelector('.page__status')?.textContent || '').trim()`);
  await waitPage(U('color-picker'));
  await click('.t-button', 0);
  await click('.t-color-picker__swatch', 2);
  check('payload.colorPicker.change', (await status()) === 'change: #e37318', await status(), 'change.context.value 取出色值');
  await waitPage(U('guide'));
  await click('.t-button', 0);
  await click('.t-guide__btn--primary');
  check('payload.guide.change', (await status()) === 'step: 1', await status(), 'change.current 取出步骤');
  await waitPage(U('popover'));
  await click('.t-popover .t-button', 0);
  check('payload.popover.visibleChange', (await status()).startsWith('popover:'), await status(), 'visible-change 对象化后受控气泡仍正常');

  // ---- 第二批：单字段高频 context 事件（demo 从 UTSJSONObject 取字段后 status 文本不变）----
  await waitPage(U('rate'));
  await click('.t-rate__icon', 3);
  check('payload.rate.value', (await status()).includes('change: 4'), await status(), 'change.value 取出星级');
  await waitPage(U('tabs'));
  await click('.t-tabs__item', 1);
  check('payload.tabs.value', (await status()).startsWith('change:'), await status(), 'change.value 取出选项值');
  await waitPage(U('tree-select'));
  await click('.t-tree-select__item', 0);
  check('payload.treeSelect.value', (await status()).startsWith('change:'), await status(), 'change.value/level 取出选中项');
  await waitPage(U('stepper'));
  await click('.t-stepper__plus', 0);
  check('payload.stepper.value', (await status()).includes('change: 3'), await status(), 'change.value 取出步进值');
  await click('.t-stepper__minus', 1);
  await click('.t-stepper__minus', 1);
  await click('.t-stepper__minus', 1);
  check('payload.stepper.overlimit', (await status()).includes('overlimit: minus'), await status(), 'overlimit.type 取出边界类型');
  await waitPage(U('slider'));
  await click('.t-slider__tap', 5);
  check('payload.slider.value', (await status()).startsWith('change:'), await status(), 'change.value 取出滑动值');
  await waitPage(U('checkbox'));
  await click('.t-checkbox', 0);
  check('payload.checkbox.checked', (await status()).startsWith('change:'), await status(), 'change.checked 取出勾选态');
  await waitPage(U('drawer'));
  await click('.t-button', 0);
  await click('.t-drawer__item', 1);
  check('payload.drawer.itemClick', (await status()) === 'item: 1', await status(), 'item-click.index 取出序号');

  // ---- 第三批：日期/选择器组 ----
  await waitPage(U('calendar'));
  await click('.t-calendar__cell', 10);
  check('payload.calendar.change', (await status()).startsWith('change:'), await status(), 'change.value 取出日期');
  await click('.t-calendar__close', 0);
  check('payload.calendar.close', (await status()).startsWith('close:'), await status(), 'close.trigger 取出来源');
  await waitPage(U('picker'));
  await click('.t-button', 0);
  await click('.t-picker__confirm', 0);
  check('payload.picker.confirm', (await status()).startsWith('confirm:'), await status(), 'confirm.value 取出选中值');
  await waitPage(U('date-time-picker'));
  await click('.t-button', 0);
  await click('.t-picker__option', 3);
  check('payload.dateTime.pick', (await status()).startsWith('pick:'), await status(), 'pick.value 取出索引串');
  await click('.t-picker__confirm', 0);
  check('payload.dateTime.confirm', (await status()).startsWith('confirm:'), await status(), 'confirm.value 取出索引串');

  // ---- 第四批：swiper/search/action-sheet/cascader ----
  await waitPage(U('swiper'));
  await click('.t-swiper__image', 0);
  check('payload.swiper.click', (await status()).startsWith('click:'), await status(), 'click.index 取出序号');
  await waitPage(U('search'));
  await click('.t-search__input', 0);
  await type('abc');
  await click('.t-search__clear', 0);
  check('payload.search.clear', (await status()).startsWith('clear:'), await status(), 'clear.value 从 context 取出');
  await waitPage(U('action-sheet'));
  await click('.t-button', 0);
  await click('.t-action-sheet__list-item', 0);
  check('payload.actionSheet.selected', (await status()).startsWith('selected:'), await status(), 'selected.index 取出序号');
  await waitPage(U('cascader'));
  await click('.t-button', 0);
  await click('.t-cascader__option', 1);
  check('payload.cascader.change', (await status()).startsWith('change:'), await status(), 'change.value 取出索引串');

  // ---- 第五批：image-viewer/message/dialog/comment ----
  await waitPage(U('image-viewer'));
  await click('.t-button', 0);
  await click('.t-image-viewer__nav-btn', 1);
  check('payload.imageViewer.step', (await status()).startsWith('index:'), await status(), '翻页同时触发 change context 与 index-change');
  await waitPage(U('image-viewer'));
  await click('.t-button', 2);
  await click('.t-image-viewer__actions .t-icon', 1);
  check('payload.imageViewer.delete', (await status()).startsWith('delete:'), await status(), 'delete.index 取出序号');
  await waitPage(U('message'));
  await click('.t-message__link', 0);
  check('payload.message.linkClick', (await status()) === 'link-click', await status(), 'link-click context 不破坏无参监听');
  await waitPage(U('dialog'));
  await click('.t-button', 0);
  await click('.t-dialog__button', 0, '确定');
  check('payload.dialog.confirm', (await status()) === 'close', await status(), 'confirm context 不破坏关闭路径');
  await waitPage(U('comment'));
  await click('.t-comment__action', 0);
  check('payload.comment.actions', (await status()).startsWith('actions:'), await status(), 'actions.action 取出动作');
  await click('.t-comment__folds', 0);
  check('payload.comment.folds', (await status()).startsWith('folds:'), await status(), 'folds.fold 取出折叠态');

  // ---- 第六批：dropdown-item/indexes/draggable ----
  await waitPage(U('dropdown-item'));
  await click('.t-dropdown-item__option', 0);
  check('payload.dropdownItem.change', (await status()).startsWith('change:'), await status(), 'change.value 取出选项值');
  await waitPage(U('indexes'));
  await click('.t-indexes__item', 2);
  check('payload.indexes.change', (await status()).startsWith('change:'), await status(), 'change.index 取出索引');
  await waitPage(U('draggable'));
  // 根节点被 slot 内容覆盖，真实坐标点击命中子节点；派发根节点 click 验证 onTap 的 start/move/end 链路
  await evaluate(`document.querySelector('.t-draggable')?.click()`);
  check('payload.draggable.end', (await status()) === 'end', await status(), 'end context 不破坏无参监听');

  // ---- 第七批：form/upload ----
  await waitPage(U('form'));
  await click('.t-button', 0);
  check('payload.form.submit', (await status()).startsWith('submit:'), await status(), 'submit.validateResult 取出表单数据');
  await waitPage(U('upload'));
  await click('.t-upload__add', 0);
  check('payload.upload.add', (await status()) === 'add' || (await status()).startsWith('request:'), await status(), 'add/request 链路不破坏无参监听');
  await click('.t-upload__remove', 0);
  check('payload.upload.remove', (await status()).startsWith('remove:'), await status(), 'remove.index 取出删除序号');

  // ---- 第九批：最后的可做待补 ----
  await waitPage(U('checkbox-group'));
  await click('.t-checkbox', 1);
  check('payload.checkboxGroup.change', (await status()).startsWith('change:'), await status(), 'change.value 取出选中集合');
  await waitPage(U('side-bar'));
  await click('.t-side-bar__item', 1);
  check('payload.sideBar.change', (await status()).startsWith('change:'), await status(), 'change.value 取出选中项');
  await waitPage(U('segmented'));
  await click('.t-segmented__item', 1);
  check('payload.segmented.change', await evaluate(`document.querySelectorAll('.t-segmented__item--active').length > 0`), '有激活项', 'change.value 驱动受控值');
  await waitPage(U('popup'));
  await click('.t-button', 0);
  check('payload.popup.visibleChange', await evaluate(`document.querySelectorAll('.t-popup').length > 0`), '弹层已开', 'visible-change.visible 驱动受控显隐');

  // ---- 第十一批：scroll 与上传落位长尾 ----
  await waitPage(U('sticky'));
  await click('.t-button', 0);
  check('payload.sticky.scroll', (await status()) === 'scroll: 160:true', await status(), 'scroll.scrollTop 与 isFixed 从 context 取出');
  await waitPage(U('upload'));
  // 第 1 个 upload 受 max=1 限制不渲染 add 按钮，故可点击的 add 索引整体前移 1
  await click('.t-upload__add', 1);
  check('payload.upload.drop', (await status()).startsWith('drop:'), await status(), 'drop.files 取出文件串');
  await click('.t-upload__add', 2);
  check('payload.upload.success', (await status()).startsWith('success:'), await status(), 'success.files 取出文件串');
  await waitPage(U('pull-down-refresh'));
  await evaluate(`new Promise(r => { const el = document.querySelector('.t-pull-down-refresh'); if (el) { el.scrollTop = 60; el.dispatchEvent(new Event('scroll')); } setTimeout(r, 250); })`);
  check('payload.pullDownRefresh.scroll', (await status()).startsWith('scroll:'), await status(), 'scroll.scrollTop 从 UniScrollEvent 透传');
} });
