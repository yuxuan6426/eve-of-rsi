function kit = prl_fig_kit()
% PRL_FIG_KIT  Reusable MATLAB PRL / APS publication-grade figure toolkit.
%
% Style contract:
%   - Background : 100% pure white (#FFFFFF), zero tinted boxes or gray strips
%   - Axes       : Pure black (#000000) 4-sided closed box, inward ticks,
%                  whisper-light major grid (#E2E6EA), minor grid disabled
%   - Palette    : Navy #1F4E79 | Physics Blue #0072B2 | Vermilion Red #D62728
%                  Amber Orange #E69F00 | Pure Black #000000
%   - Typography : zh-en -> CJK in SimSun (宋体), Latin/digits/math in Times New Roman
%                  en    -> 100% pure Times New Roman
%   - Callouts   : Pure-white black-bordered boxes with black leader lines
%                  positioned strictly outside curve/arrow/scanline envelopes
%   - Export     : Archival 300 DPI PNG + pure vector SVG (-painters) +
%                  2x 24-bit TrueColor lossless animated WebP + compatible GIF
%
% Example:
%   addpath('D:/matlab-prl-figure-kit/matlab');
%   kit = prl_fig_kit();
%   fig = kit.initFigure();
%   ax  = axes(fig, 'Position', [0.10 0.17 0.85 0.58]);
%   kit.styleAxes(ax);

kitRoot = fileparts(fileparts(mfilename('fullpath')));

% PRL minimal blue-red-black palette
C.bg        = [1.000 1.000 1.000]; % #FFFFFF Pure white
C.black     = [0.000 0.000 0.000]; % #000000 Primary ink, frames, ticks, callout borders
C.navy      = [0.122 0.306 0.475]; % #1F4E79 Navy blue (B field, boundaries, baseline)
C.blue      = [0.000 0.447 0.698]; % #0072B2 Bright physics blue (+e, primary series)
C.red       = [0.839 0.153 0.157]; % #D62728 Vermilion red (-e, contrast series, cursor)
C.orange    = [0.902 0.624 0.000]; % #E69F00 Crisp amber-orange (E field, secondary series)
C.orangeTxt = [0.760 0.440 0.000]; % Deeper print-legible amber for small text on white
C.grid      = [0.886 0.902 0.918]; % #E2E6EA Whisper-light major gridline
C.slab1     = [0.955 0.968 0.982]; % Technical schematic top face
C.slab2     = [0.890 0.915 0.942]; % Technical schematic front face
C.slab3     = [0.830 0.865 0.902]; % Technical schematic side face

% Exact Times New Roman Unicode symbols (never corrupted by sprintf)
SYM.minus = char(8722); % true mathematical minus (−)
SYM.deg   = char(176);  % crisp degree sign (°)
SYM.times = char(215);  % crisp multiplication sign (×)
SYM.dot   = char(183);  % middle dot (·)

kit.root              = kitRoot;
kit.C                 = C;
kit.SYM               = SYM;
kit.initFigure        = @(varargin) initFigureImpl(C, varargin{:});
kit.styleAxes         = @(ax) styleAxesImpl(ax, C);
kit.addHeader         = @(fig, titleStr) addHeaderImpl(fig, C, titleStr);
kit.addStateLine      = @(fig, initStr) addStateLineImpl(fig, C, initStr);
kit.addFooter         = @(fig, footStr) addFooterImpl(fig, C, footStr);
kit.panelTitle        = @(ax, x, y, str) panelTitleImpl(ax, x, y, str, C);
kit.fmtText           = @fmtTextImpl;
kit.sciTex            = @(val, dec) sciTexImpl(val, dec, SYM.minus, SYM.times);
kit.numMinus          = @(k) numMinusImpl(k, SYM.minus);
kit.tint              = @tintImpl;
kit.drawLeaderCallout = @(ax, xT, yT, xB, yB, str, varargin) drawLeaderImpl(ax, xT, yT, xB, yB, str, C, varargin{:});
kit.makeArrow2D       = @makeArrow2DImpl;
kit.updateArrow2D     = @updateArrow2DImpl;
kit.exportStatic      = @exportStaticImpl;
kit.exportAnim        = @(fig, basePath, updateFn, steps, delayMs, varargin) ...
    exportAnimImpl(fig, basePath, updateFn, steps, delayMs, kitRoot, varargin{:});
end

function fig = initFigureImpl(C, widthPx, heightPx)
if nargin < 2 || isempty(widthPx),  widthPx  = 1080; end
if nargin < 3 || isempty(heightPx), heightPx = 560;  end
fig = figure('Visible', 'off', 'Color', C.bg, 'InvertHardcopy', 'off', ...
    'Units', 'pixels', 'Position', [60 60 widthPx heightPx], ...
    'Renderer', 'painters', 'GraphicsSmoothing', 'on', ...
    'DefaultAxesFontName', 'Times New Roman', ...
    'DefaultAxesFontSize', 12.2, ...
    'DefaultAxesTickLabelInterpreter', 'tex', ...
    'DefaultTextFontName', 'Times New Roman', ...
    'DefaultTextInterpreter', 'tex', ...
    'DefaultLegendFontName', 'Times New Roman', ...
    'DefaultLegendInterpreter', 'tex');
fig.PaperPositionMode = 'auto';
end

function styleAxesImpl(ax, C)
set(ax, 'Color', C.bg, 'Box', 'on', 'Layer', 'bottom', ...
    'LineWidth', 1.2, 'TickDir', 'in', 'TickLength', [0.014 0.014], ...
    'XColor', C.black, 'YColor', C.black, 'ZColor', C.black, ...
    'GridColor', C.grid, 'GridAlpha', 1.0, 'GridLineStyle', '-', ...
    'MinorGridLineStyle', 'none', ...
    'FontName', 'Times New Roman', 'FontSize', 12.2, 'TickLabelInterpreter', 'tex');
hold(ax, 'on');
end

function addHeaderImpl(fig, C, titleStr)
annotation(fig, 'textbox', [0.045 0.905 0.915 0.075], ...
    'String', titleStr, 'EdgeColor', 'none', 'BackgroundColor', 'none', ...
    'FontName', 'Times New Roman', 'FontSize', 18.5, 'FontWeight', 'normal', ...
    'Interpreter', 'tex', 'Color', C.black, 'Margin', 0, ...
    'VerticalAlignment', 'middle', 'HorizontalAlignment', 'left');
annotation(fig, 'line', [0.045 0.960], [0.836 0.836], 'Color', C.black, 'LineWidth', 0.75);
end

function h = addStateLineImpl(fig, C, initStr)
h = annotation(fig, 'textbox', [0.045 0.846 0.915 0.052], ...
    'String', initStr, 'EdgeColor', 'none', 'BackgroundColor', 'none', ...
    'FontName', 'Times New Roman', 'FontSize', 12.2, 'FontWeight', 'normal', ...
    'Interpreter', 'tex', 'Color', C.black, 'Margin', 0, ...
    'VerticalAlignment', 'middle', 'HorizontalAlignment', 'left');
end

function addFooterImpl(fig, C, footStr)
annotation(fig, 'textbox', [0.045 0.012 0.915 0.064], ...
    'String', footStr, 'EdgeColor', 'none', 'BackgroundColor', 'none', ...
    'FontName', 'Times New Roman', 'FontSize', 11.0, 'FontWeight', 'normal', ...
    'Interpreter', 'tex', 'Color', C.black, 'Margin', 0, ...
    'VerticalAlignment', 'middle', 'HorizontalAlignment', 'left');
end

function panelTitleImpl(ax, x, y, str, C)
text(ax, x, y, str, 'FontName', 'Times New Roman', 'FontSize', 13.5, ...
    'FontWeight', 'normal', 'Color', C.black, 'Interpreter', 'tex', ...
    'HorizontalAlignment', 'left', 'VerticalAlignment', 'middle');
end

function out = fmtTextImpl(zhStr, enStr, lang)
% Enforce SimSun (宋体) on CJK runs + Times New Roman on Western/digits/math in zh-en,
% and pure Times New Roman in en. Guards against double-wrapping.
if string(lang) == "en"
    out = char(enStr);
    return;
end
str = char(zhStr);
if contains(str, '\fontname{')
    out = str;
    return;
end
codes = double(str);
isCJK = (codes >= 12288 & codes <= 12351) | ... % CJK symbols & punctuation
        (codes >= 19968 & codes <= 40959) | ... % CJK unified ideographs
        (codes >= 65280 & codes <= 65519);      % Fullwidth punctuation
if ~any(isCJK)
    out = str;
    return;
end
parts = {};
n = numel(str);
i = 1;
while i <= n
    if isCJK(i)
        j = i;
        while j < n && isCJK(j+1), j = j + 1; end
        parts{end+1} = ['{\fontname{宋体}' str(i:j) '}']; %#ok<AGROW>
        i = j + 1;
    else
        j = i;
        while j < n && ~isCJK(j+1), j = j + 1; end
        parts{end+1} = str(i:j); %#ok<AGROW>
        i = j + 1;
    end
end
out = [parts{:}];
end

function s = sciTexImpl(val, dec, minusChar, timesChar)
if val == 0 || isnan(val)
    s = '0';
    return;
end
sgn = '';
if val < 0
    sgn = minusChar;
    val = abs(val);
end
ex = floor(log10(val));
mant = val / 10^ex;
if abs(ex) <= 2 && val >= 0.01
    s = sprintf('%s%.*g', sgn, dec + 1, val);
else
    s = sprintf('%s%.*f %s 10^{%s}', sgn, dec, mant, timesChar, numMinusImpl(ex, minusChar));
end
end

function s = numMinusImpl(k, minusChar)
if k < 0
    s = [minusChar num2str(abs(k))];
else
    s = num2str(k);
end
end

function c = tintImpl(col, alpha)
c = alpha * col + (1 - alpha) * [1 1 1];
end

function [hLine, hTxt] = drawLeaderImpl(ax, xT, yT, xB, yB, str, C, hAlign, fontSize)
if nargin < 8 || isempty(hAlign),   hAlign   = 'left'; end
if nargin < 9 || isempty(fontSize), fontSize = 11.2;   end
hLine = plot(ax, [xT xB], [yT yB], '-', 'Color', C.black, 'LineWidth', 0.85);
hTxt  = text(ax, xB, yB, str, 'FontName', 'Times New Roman', 'FontSize', fontSize, ...
    'Color', C.black, 'Interpreter', 'tex', 'HorizontalAlignment', hAlign, ...
    'VerticalAlignment', 'middle', 'BackgroundColor', C.bg, ...
    'EdgeColor', C.black, 'LineWidth', 0.75, 'Margin', 3.0);
end

function h = makeArrow2DImpl(ax, x0, y0, dx, dy, color, lw, headLen, headWid)
h.shaft   = plot(ax, [NaN NaN], [NaN NaN], '-', 'Color', color, 'LineWidth', lw);
h.head    = patch(ax, [NaN NaN NaN], [NaN NaN NaN], color, 'EdgeColor', 'none');
h.headLen = headLen;
h.headWid = headWid;
updateArrow2DImpl(h, x0, y0, dx, dy);
end

function updateArrow2DImpl(h, x0, y0, dx, dy)
L = hypot(dx, dy);
if L < 1e-6
    set([h.shaft h.head], 'Visible', 'off');
    return;
end
ux = dx / L; uy = dy / L;
px = -uy;    py = ux;
hl = min(h.headLen, 0.42 * L);
hw = h.headWid * (hl / h.headLen);
xTip = x0 + dx; yTip = y0 + dy;
xBase = xTip - hl * ux; yBase = yTip - hl * uy;
xStop = xTip - 0.85 * hl * ux; yStop = yTip - 0.85 * hl * uy;
set(h.shaft, 'XData', [x0 xStop], 'YData', [y0 yStop], 'Visible', 'on');
set(h.head,  'XData', [xTip, xBase + hw*px, xBase - hw*px], ...
             'YData', [yTip, yBase + hw*py, yBase - hw*py], 'Visible', 'on');
end

function exportStaticImpl(fig, basePath)
outDir = fileparts(basePath);
if ~isempty(outDir) && ~isfolder(outDir), mkdir(outDir); end
drawnow;
print(fig, [basePath '.png'], '-dpng', '-r300', '-painters');
print(fig, [basePath '.svg'], '-dsvg', '-painters');
end

function exportAnimImpl(fig, basePath, updateFn, steps, delayMs, kitRoot, pyExe, endDelayMs)
if nargin < 5 || isempty(delayMs),    delayMs    = 110; end
if nargin < 7 || isempty(pyExe),      pyExe      = resolvePythonWithPillow(); end
if nargin < 8 || isempty(endDelayMs), endDelayMs = 650; end

outDir = fileparts(basePath);
if ~isempty(outDir) && ~isfolder(outDir), mkdir(outDir); end

frameDir = tempname;
mkdir(frameDir);
cleanup = onCleanup(@() removeDirSafe(frameDir)); %#ok<NASGU>

for idx = 1:numel(steps)
    updateFn(steps(idx));
    drawnow;
    print(fig, fullfile(frameDir, sprintf('frame_%04d.png', idx)), '-dpng', '-r200', '-painters');
end

packScript = fullfile(kitRoot, 'python', 'pack_animation.py');
if ~isempty(pyExe) && isfile(packScript)
    cmd = sprintf('"%s" "%s" "%s" "%s.webp" "%s.gif" %d %d', ...
        pyExe, packScript, frameDir, basePath, basePath, round(delayMs), round(endDelayMs));
    [status, msg] = system(cmd);
    if status == 0
        return;
    end
    warning('prl_fig_kit:webpPackFailed', 'pack_animation.py failed (%s); falling back to GIF.', strtrim(msg));
end

% Fallback: write GIF directly in MATLAB if Pillow-enabled Python is absent
gifFile = [basePath '.gif'];
tmpGif = [tempname(fileparts(gifFile)) '.gif'];
c2 = onCleanup(@() deleteIfFile(tmpGif)); %#ok<NASGU>
for idx = 1:numel(steps)
    rgb = imread(fullfile(frameDir, sprintf('frame_%04d.png', idx)));
    [indexed, map] = rgb2ind(rgb, 256, 'nodither');
    map(double(indexed(1, 1)) + 1, :) = [1 1 1];
    d = delayMs / 1000;
    if idx == 1 || idx == numel(steps), d = endDelayMs / 1000; end
    if idx == 1
        imwrite(indexed, map, tmpGif, 'gif', 'LoopCount', Inf, 'DelayTime', d);
    else
        imwrite(indexed, map, tmpGif, 'gif', 'WriteMode', 'append', 'DelayTime', d);
    end
end
movefile(tmpGif, gifFile, 'f');
end

function pyExe = resolvePythonWithPillow()
candidates = {};
envPy = getenv('PRL_FIG_PYTHON');
if ~isempty(envPy), candidates{end+1} = envPy; end
candidates{end+1} = fullfile(pwd, '.conda', 'python.exe');
candidates{end+1} = 'C:\ProgramData\miniconda3\python.exe';
pyExe = '';
for k = 1:numel(candidates)
    cand = candidates{k};
    if isfile(cand)
        [st, ~] = system(sprintf('"%s" -c "from PIL import Image, features; assert features.check(''webp'')"', cand));
        if st == 0
            pyExe = cand;
            return;
        end
    end
end
end

function removeDirSafe(d)
if isfolder(d), rmdir(d, 's'); end
end

function deleteIfFile(f)
if isfile(f), delete(f); end
end
