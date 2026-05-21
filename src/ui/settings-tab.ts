import { App, PluginSettingTab, Setting } from 'obsidian';
import type TokenTrackerPlugin from '../main';

export class TokenTrackerSettingTab extends PluginSettingTab {
  plugin: TokenTrackerPlugin;

  constructor(app: App, plugin: TokenTrackerPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h2', { text: 'Token Tracker 设置' });

    // Interceptor toggles
    containerEl.createEl('h3', { text: '数据捕获' });

    new Setting(containerEl)
      .setName('扫描 Claude Code 日志')
      .setDesc('从 ~/.claude/projects/ 读取 session 日志，获取 Claudian 和 CLI 的 token 用量')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.enableSessionLogScanner)
        .onChange(async (value) => {
          this.plugin.settings.enableSessionLogScanner = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('拦截 HTTPS 请求')
      .setDesc('捕获 YOLO 等插件直接发起的 AI API 调用')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.enableHttpsInterceptor)
        .onChange(async (value) => {
          this.plugin.settings.enableHttpsInterceptor = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('扫描间隔（秒）')
      .setDesc('多久检查一次新的 session 日志')
      .addText(text => text
        .setValue((this.plugin.settings.scanIntervalMs / 1000).toString())
        .onChange(async (value) => {
          const seconds = parseInt(value);
          if (!isNaN(seconds) && seconds >= 5) {
            this.plugin.settings.scanIntervalMs = seconds * 1000;
            await this.plugin.saveSettings();
          }
        }));

    // Display settings
    containerEl.createEl('h3', { text: '显示' });

    new Setting(containerEl)
      .setName('状态栏显示')
      .setDesc('在底部状态栏显示今日 token 用量')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.showStatusBar)
        .onChange(async (value) => {
          this.plugin.settings.showStatusBar = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('费用货币')
      .setDesc('显示费用时使用的货币单位')
      .addDropdown(dropdown => dropdown
        .addOption('CNY', '人民币 (¥)')
        .addOption('USD', '美元 ($)')
        .setValue(this.plugin.settings.currency)
        .onChange(async (value: 'USD' | 'CNY') => {
          this.plugin.settings.currency = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('汇率 (USD→CNY)')
      .setDesc('用于将美元费用转换为人民币')
      .addText(text => text
        .setValue(this.plugin.settings.exchangeRate.toString())
        .onChange(async (value) => {
          const rate = parseFloat(value);
          if (!isNaN(rate) && rate > 0) {
            this.plugin.settings.exchangeRate = rate;
            await this.plugin.saveSettings();
          }
        }));

    // Data management
    containerEl.createEl('h3', { text: '数据管理' });

    new Setting(containerEl)
      .setName('数据保留天数')
      .setDesc('超过此天数的记录将被自动清理')
      .addText(text => text
        .setValue(this.plugin.settings.retentionDays.toString())
        .onChange(async (value) => {
          const days = parseInt(value);
          if (!isNaN(days) && days > 0) {
            this.plugin.settings.retentionDays = days;
            await this.plugin.saveSettings();
          }
        }));

    new Setting(containerEl)
      .setName('导出数据')
      .setDesc('将所有 token 使用记录导出为 JSON 文件')
      .addButton(button => button
        .setButtonText('导出')
        .onClick(async () => {
          const records = await this.plugin.db.exportAll();
          const blob = new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `token-tracker-export-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        }));

    new Setting(containerEl)
      .setName('清除所有数据')
      .setDesc('删除所有 token 使用记录（不可恢复）')
      .addButton(button => button
        .setButtonText('清除')
        .setWarning()
        .onClick(async () => {
          if (confirm('确定要清除所有 token 使用记录吗？此操作不可恢复。')) {
            await this.plugin.db.clearAll();
            this.plugin.refreshUI();
          }
        }));
  }
}
