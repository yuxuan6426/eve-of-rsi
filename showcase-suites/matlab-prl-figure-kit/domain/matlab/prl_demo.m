function prl_demo(outDir, exportAnim)
% PRL_DEMO  Minimal self-contained smoke test for prl_fig_kit.
% Generates bilingual zh-en (SimSun + Times New Roman) and en (pure Times New Roman)
% PRL-styled figures (300 DPI PNG, pure vector SVG, and optional lossless 2x WebP + GIF).

if nargin < 1 || isempty(outDir)
    outDir = fullfile(fileparts(fileparts(mfilename('fullpath'))), 'out', 'matlab-demo');
end
if nargin < 2 || isempty(exportAnim)
    exportAnim = false;
end

kit = prl_fig_kit();
C   = kit.C;
SYM = kit.SYM;

for lang = ["zh-en", "en"]
    tr = @(zh, en) kit.fmtText(zh, en, lang);
    fig = kit.initFigure(1080, 560);
    cleanup = onCleanup(@() close(fig)); %#ok<NASGU>

    kit.addHeader(fig, tr('PRL 风格标准示例：阻尼谐振响应', 'PRL Reference Example: Damped Harmonic Response'));
    state = kit.addStateLine(fig, '');
    kit.addFooter(fig, tr( ...
        ['纯白底、四边纯黑内刻度框、中文宋体配西文数字 Times New Roman；\zeta = 0.15，阻尼衰减包络 exp(' SYM.minus '\zeta\omega_{0}{\itt})。'], ...
        ['Pure white ground, closed inward-tick PRL box, pure Times New Roman; \zeta = 0.15 with decay envelope exp(' SYM.minus '\zeta\omega_{0}{\itt}).']));

    ax = axes(fig, 'Position', [0.10 0.175 0.85 0.585]);
    kit.styleAxes(ax);
    t = linspace(0, 12, 400);
    zeta = 0.15;
    env = exp(-zeta * t);
    y1  = env .* cos(2 * t);
    y2  = -env .* sin(2 * t);

    plot(ax, t,  env, '--', 'Color', C.navy,   'LineWidth', 1.4);
    plot(ax, t, -env, '--', 'Color', C.navy,   'LineWidth', 1.4);
    h1 = plot(ax, t, y1, '-', 'Color', C.blue, 'LineWidth', 2.6);
    h2 = plot(ax, t, y2, '-', 'Color', C.red,  'LineWidth', 2.2);
    hSweep = plot(ax, [NaN NaN], [-1.15 1.15], ':', 'Color', C.black, 'LineWidth', 1.0);
    hDot1  = plot(ax, NaN, NaN, 'o', 'MarkerSize', 8.5, 'MarkerFaceColor', C.blue, 'MarkerEdgeColor', C.bg, 'LineWidth', 1.2);
    hDot2  = plot(ax, NaN, NaN, 'o', 'MarkerSize', 8.5, 'MarkerFaceColor', C.red,  'MarkerEdgeColor', C.bg, 'LineWidth', 1.2);

    kit.drawLeaderCallout(ax, 3.14, exp(-zeta*3.14), 5.8, 0.92, ...
        tr(['衰减包络 exp(' SYM.minus '0.15{\itt})'], ['Envelope exp(' SYM.minus '0.15{\itt})']), 'left');

    xlim(ax, [0 12]); ylim(ax, [-1.22 1.22]);
    xticks(ax, 0:2:12); yticks(ax, -1:0.5:1);
    grid(ax, 'on');
    xlabel(ax, tr('无量纲时间 \omega_{0}{\itt}', 'Dimensionless Time \omega_{0}{\itt}'), 'FontSize', 13, 'Color', C.black);
    ylabel(ax, tr('归一化幅值 {\itA} / {\itA}_{0}', 'Normalized Amplitude {\itA} / {\itA}_{0}'), 'FontSize', 13, 'Color', C.black);

    legend(ax, [h1 h2], ...
        {tr('位移响应 {\itx}({\itt})', 'Displacement {\itx}({\itt})'), ...
         tr('速度响应 {\itv}({\itt})', 'Velocity {\itv}({\itt})')}, ...
        'Location', 'southeast', 'Color', C.bg, 'EdgeColor', C.black, 'LineWidth', 0.75, 'FontSize', 11.5);

    steps = linspace(0, 12, 25);
    updateFn = @(tv) updateDemo(tv);
    updateFn(3.14);

    base = fullfile(outDir, char(lang), 'prl-demo');
    kit.exportStatic(fig, base);
    if exportAnim
        kit.exportAnim(fig, base, updateFn, steps, 100);
        extNote = ' + .webp + .gif';
    else
        extNote = '';
    end
    fprintf('[prl_demo] %-5s -> %s.png + .svg%s\n', lang, base, extNote);
    clear cleanup
end

    function updateDemo(tv)
        ev = exp(-zeta * tv);
        v1 = ev * cos(2 * tv);
        v2 = -ev * sin(2 * tv);
        set(hSweep, 'XData', [tv tv]);
        set(hDot1,  'XData', tv, 'YData', v1);
        set(hDot2,  'XData', tv, 'YData', v2);
        state.String = kit.fmtText( ...
            sprintf('\\omega_{0}{\\itt} = %4.2f   |   {\\itx} = %s   |   {\\itv} = %s   |   包络 = %.3f', ...
                tv, fmtSigned(v1, SYM.minus), fmtSigned(v2, SYM.minus), ev), ...
            sprintf('\\omega_{0}{\\itt} = %4.2f   |   {\\itx} = %s   |   {\\itv} = %s   |   Envelope = %.3f', ...
                tv, fmtSigned(v1, SYM.minus), fmtSigned(v2, SYM.minus), ev), lang);
    end
end

function s = fmtSigned(v, minusChar)
if v < 0
    s = sprintf('%s%.3f', minusChar, abs(v));
else
    s = sprintf(' %.3f', v);
end
end
