// Application State, Form Rendering, Palette Extraction, JSON Save/Load & Export
(function () {
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const state = {
    mode: "oc",
    theme: "tactical",
    oc: deepClone(DEMO_PRESETS.oc.oc),
    friend: deepClone(DEMO_PRESETS.friend.friend),
    commission: deepClone(DEMO_PRESETS.commission.commission)
  };

  const canvas = document.getElementById("cardCanvas");
  const themeGrid = document.getElementById("themeGrid");
  const formContainer = document.getElementById("modeFormContainer");
  const previewMeta = document.getElementById("previewMeta");
  const workspace = document.getElementById("workspace");
  const toastEl = document.getElementById("toast");

  let renderScheduled = false;
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2400);
  }

  function scheduleRender() {
    if (renderScheduled) return;
    renderScheduled = true;
    requestAnimationFrame(async () => {
      renderScheduled = false;
      const { w, h } = getCanvasBaseSize(state);
      previewMeta.textContent =
        "当前比例：" + w + " × " + h + "（超清 2x 导出 " + (w * 2) + " × " + (h * 2) + " px）";
      await renderCard(canvas, state, 1);
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // HTML-escape any user-entered string before inserting it into innerHTML (XSS safety)
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
  const escapeAttr = esc;

  const AI_DEMO_NOTE = "内置示例图为 AI 生成占位图，仅供排版预览，请上传您的原创/约稿立绘替换（纯本地处理，绝不上传）";


  // Render 8-Theme Grid
  function renderThemeGrid() {
    themeGrid.innerHTML = THEMES.map((t) => {
      const active = t.id === state.theme ? " active" : "";
      const dots = t.previewDots
        .map((c) => '<span class="theme-dot" style="background:' + c + '"></span>')
        .join("");
      return (
        '<button class="theme-card' + active + '" data-theme="' + t.id + '">' +
          '<div><span class="theme-card-name">' + t.name + '</span>' +
          '<span class="theme-card-tag">' + t.tag + '</span></div>' +
          '<div class="theme-dots">' + dots + '</div>' +
        '</button>'
      );
    }).join("");

    themeGrid.querySelectorAll(".theme-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.theme = btn.dataset.theme;
        renderThemeGrid();
        scheduleRender();
      });
    });
  }

  // ============================================================
  // MODE 1 FORM: OC CHARACTER SHEET
  // ============================================================
  function renderOCForm() {
    const oc = state.oc;
    formContainer.innerHTML = `
      <section class="panel-section">
        <div class="section-header">
          <div class="section-title">官方示例角色一键切换 <span class="section-badge">3 套旗舰人设</span></div>
        </div>
        <div class="upload-bar" style="margin-bottom:12px;">
          <button class="btn btn-sm btn-soft" data-ocpreset="tactical">星野琉璃 · 战术档案</button>
          <button class="btn btn-sm btn-soft" data-ocpreset="arcane">塞蕾娜 · 复古神秘学</button>
          <button class="btn btn-sm btn-soft" data-ocpreset="street">零号糖霜 · 潮流街头</button>
        </div>
        <p class="demo-ai-note">🖼️ ${AI_DEMO_NOTE}</p>
        <div class="field">
          <label>卡片比例</label>
          <select id="ocAspect">
            <option value="3:4" ${oc.aspect === "3:4" ? "selected" : ""}>3:4 竖版设定卡（小红书 / 手机展示推荐）</option>
            <option value="4:3" ${oc.aspect === "4:3" ? "selected" : ""}>4:3 横版档案卡（电脑 / 企划投稿）</option>
            <option value="16:9" ${oc.aspect === "16:9" ? "selected" : ""}>16:9 宽屏展示卡（视频 / B站封面）</option>
          </select>
        </div>
        <div class="upload-bar">
          <button class="btn btn-soft" id="btnUploadPortrait">上传 OC 立绘</button>
          <button class="btn btn-sm" id="btnExtractPalette">从立绘一键取色</button>
          <input type="file" id="inputPortrait" class="hidden-input" accept="image/*" />
        </div>
        <div class="slider-grid">
          <div class="slider-item">
            <label>立绘缩放 <span id="valZoom">${Math.round(oc.portraitZoom * 100)}%</span></label>
            <input type="range" id="ocZoom" min="0.6" max="2.2" step="0.02" value="${oc.portraitZoom}" />
          </div>
          <div class="slider-item">
            <label>水平偏移 <span id="valX">${oc.portraitX}%</span></label>
            <input type="range" id="ocX" min="-45" max="45" step="1" value="${oc.portraitX}" />
          </div>
          <div class="slider-item">
            <label>垂直偏移 <span id="valY">${oc.portraitY}%</span></label>
            <input type="range" id="ocY" min="-45" max="45" step="1" value="${oc.portraitY}" />
          </div>
        </div>
        <div class="toggle-row">
          <label class="checkbox-label"><input type="checkbox" id="ocFlip" ${oc.portraitFlip ? "checked" : ""} /> 水平翻转</label>
          <label class="checkbox-label"><input type="checkbox" id="ocVignette" ${oc.portraitVignette ? "checked" : ""} /> 柔和暗角氛围</label>
        </div>
      </section>

      <section class="panel-section">
        <div class="section-header">
          <div class="section-title">角色五色卡 <span class="section-badge">点击可手动微调</span></div>
        </div>
        <div class="palette-editor" id="paletteEditor">
          ${oc.palette.map((hex, i) => `
            <div class="swatch-box">
              <input type="color" data-pidx="${i}" value="${escapeAttr(hex)}" />
              <span class="swatch-hex" id="phex-${i}">${escapeAttr(hex)}</span>
            </div>
          `).join("")}
        </div>
      </section>

      <section class="panel-section">
        <div class="section-header">
          <div class="section-title">角色基础信息</div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>角色名</label>
            <input type="text" id="ocName" value="${escapeAttr(oc.name)}" />
          </div>
          <div class="field">
            <label>英文 / 日文副名</label>
            <input type="text" id="ocSubname" value="${escapeAttr(oc.subname)}" />
          </div>
        </div>
        <div class="field">
          <label>稀有度 / 评级徽章（如 ★★★★★★ / SSR / S-RANK / 隐藏）</label>
          <input type="text" id="ocRarity" value="${escapeAttr(oc.rarity || '★★★★★★')}" />
        </div>
        <div class="field">
          <label>一句话设定 / 代表台词</label>
          <input type="text" id="ocQuote" value="${escapeAttr(oc.quote)}" />
        </div>
        <div class="field-row">
          <div class="field"><label>性别</label><input type="text" id="ocGender" value="${escapeAttr(oc.gender)}" /></div>
          <div class="field"><label>年龄</label><input type="text" id="ocAge" value="${escapeAttr(oc.age)}" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>身高</label><input type="text" id="ocHeight" value="${escapeAttr(oc.height)}" /></div>
          <div class="field"><label>生日</label><input type="text" id="ocBirthday" value="${escapeAttr(oc.birthday)}" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>阵营 / 所属</label><input type="text" id="ocFaction" value="${escapeAttr(oc.faction)}" /></div>
          <div class="field"><label>物种 / 职业</label><input type="text" id="ocSpecies" value="${escapeAttr(oc.species)}" /></div>
        </div>
        <div class="field">
          <label>性格关键词（逗号或空格分隔）</label>
          <input type="text" id="ocTags" value="${escapeAttr(oc.tags)}" />
        </div>
        <div class="field">
          <label>背景简介 / 设定补充</label>
          <textarea id="ocBio">${escapeAttr(oc.bio)}</textarea>
        </div>
        <div class="field">
          <label>底部署名水印（设主 / 画师）</label>
          <input type="text" id="ocWatermark" value="${escapeAttr(oc.watermark)}" />
        </div>
        <div class="toggle-row">
          <label class="checkbox-label"><input type="checkbox" id="ocShowWatermark" ${oc.showWatermark ? "checked" : ""} /> 显示底部署名</label>
          <label class="checkbox-label"><input type="checkbox" id="ocShowRadar" ${oc.showRadar ? "checked" : ""} /> 显示六维属性雷达图</label>
        </div>
      </section>

      <section class="panel-section">
        <div class="section-header">
          <div class="section-title">六维属性雷达图 <span class="section-badge">维度名可自定义</span></div>
        </div>
        <div class="radar-editor">
          ${oc.radar.map((item, i) => `
            <div class="radar-row">
              <input type="text" data-rlabel="${i}" value="${escapeAttr(item.label)}" />
              <input type="range" data-rval="${i}" min="0" max="100" step="1" value="${item.value}" />
              <span class="radar-val" id="rnum-${i}">${item.value}</span>
            </div>
          `).join("")}
        </div>
      </section>
    `;

    // Bind events
    const bindInput = (id, key) => {
      document.getElementById(id).addEventListener("input", (e) => {
        oc[key] = e.target.value;
        scheduleRender();
      });
    };
    document.getElementById("ocAspect").addEventListener("change", (e) => {
      oc.aspect = e.target.value;
      scheduleRender();
    });
    bindInput("ocName", "name");
    bindInput("ocSubname", "subname");
    bindInput("ocRarity", "rarity");
    bindInput("ocQuote", "quote");
    bindInput("ocGender", "gender");
    bindInput("ocAge", "age");
    bindInput("ocHeight", "height");
    bindInput("ocBirthday", "birthday");
    bindInput("ocFaction", "faction");
    bindInput("ocSpecies", "species");
    bindInput("ocTags", "tags");
    bindInput("ocBio", "bio");
    bindInput("ocWatermark", "watermark");

    document.getElementById("ocZoom").addEventListener("input", (e) => {
      oc.portraitZoom = parseFloat(e.target.value);
      document.getElementById("valZoom").textContent = Math.round(oc.portraitZoom * 100) + "%";
      scheduleRender();
    });
    document.getElementById("ocX").addEventListener("input", (e) => {
      oc.portraitX = parseInt(e.target.value, 10);
      document.getElementById("valX").textContent = oc.portraitX + "%";
      scheduleRender();
    });
    document.getElementById("ocY").addEventListener("input", (e) => {
      oc.portraitY = parseInt(e.target.value, 10);
      document.getElementById("valY").textContent = oc.portraitY + "%";
      scheduleRender();
    });
    document.getElementById("ocFlip").addEventListener("change", (e) => {
      oc.portraitFlip = e.target.checked;
      scheduleRender();
    });
    document.getElementById("ocVignette").addEventListener("change", (e) => {
      oc.portraitVignette = e.target.checked;
      scheduleRender();
    });
    document.getElementById("ocShowWatermark").addEventListener("change", (e) => {
      oc.showWatermark = e.target.checked;
      scheduleRender();
    });
    document.getElementById("ocShowRadar").addEventListener("change", (e) => {
      oc.showRadar = e.target.checked;
      scheduleRender();
    });

    // 3 one-click OC character presets
    formContainer.querySelectorAll("button[data-ocpreset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.ocpreset;
        const p = DEMO_OC_PRESETS[key];
        if (!p) return;
        state.theme = p.theme;
        state.oc = deepClone(p.oc);
        renderThemeGrid();
        renderOCForm();
        scheduleRender();
        showToast("已切换示例角色：" + p.oc.name);
      });
    });

    // Portrait upload
    const inputPortrait = document.getElementById("inputPortrait");
    document.getElementById("btnUploadPortrait").addEventListener("click", () => inputPortrait.click());
    inputPortrait.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      oc.portrait = await readFileAsDataUrl(file);
      const extracted = await extractPaletteFromDataUrl(oc.portrait);
      if (extracted) {
        oc.palette = extracted;
        renderOCForm();
      }
      scheduleRender();
      showToast("立绘已上传，已自动提取五色卡！");
    });

    // Manual palette extraction button
    document.getElementById("btnExtractPalette").addEventListener("click", async () => {
      const extracted = await extractPaletteFromDataUrl(oc.portrait);
      if (extracted) {
        oc.palette = extracted;
        renderOCForm();
        scheduleRender();
        showToast("已从当前立绘一键提取 5 色色卡");
      }
    });

    // Swatch color pickers
    formContainer.querySelectorAll("input[data-pidx]").forEach((el) => {
      el.addEventListener("input", (e) => {
        const idx = parseInt(el.dataset.pidx, 10);
        const hex = e.target.value.toUpperCase();
        oc.palette[idx] = hex;
        document.getElementById("phex-" + idx).textContent = hex;
        scheduleRender();
      });
    });

    // Radar editors
    formContainer.querySelectorAll("input[data-rlabel]").forEach((el) => {
      el.addEventListener("input", (e) => {
        oc.radar[parseInt(el.dataset.rlabel, 10)].label = e.target.value;
        scheduleRender();
      });
    });
    formContainer.querySelectorAll("input[data-rval]").forEach((el) => {
      el.addEventListener("input", (e) => {
        const idx = parseInt(el.dataset.rval, 10);
        const val = parseInt(e.target.value, 10);
        oc.radar[idx].value = val;
        document.getElementById("rnum-" + idx).textContent = val;
        scheduleRender();
      });
    });
  }

  // ============================================================
  // MODE 2 FORM: FRIEND CARD (扩列条)
  // ============================================================
  function renderFriendForm() {
    const fr = state.friend;
    formContainer.innerHTML = `
      <section class="panel-section">
        <div class="section-header">
          <div class="section-title">扩列条比例与头像 / 头图</div>
        </div>
        <div class="field">
          <label>卡片比例</label>
          <select id="frAspect">
            <option value="3:4" ${fr.aspect === "3:4" ? "selected" : ""}>3:4 小红书扩列卡（1200×1600）</option>
            <option value="9:16" ${fr.aspect === "9:16" ? "selected" : ""}>9:16 手机长图扩列条（1080×1920）</option>
          </select>
        </div>
        <div class="upload-bar">
          <button class="btn btn-soft" id="btnUploadAvatar">上传头像</button>
          <button class="btn" id="btnUploadBanner">上传顶部头图</button>
          <input type="file" id="inputAvatar" class="hidden-input" accept="image/*" />
          <input type="file" id="inputBanner" class="hidden-input" accept="image/*" />
        </div>
        <p class="demo-ai-note">🖼️ ${AI_DEMO_NOTE}</p>
        <div class="slider-grid">
          <div class="slider-item">
            <label>头像缩放 <span id="valAvZoom">${Math.round(fr.avatarZoom * 100)}%</span></label>
            <input type="range" id="frAvZoom" min="0.8" max="2.2" step="0.02" value="${fr.avatarZoom}" />
          </div>
          <div class="slider-item">
            <label>头图垂直微调 <span id="valBnY">${fr.bannerY}%</span></label>
            <input type="range" id="frBnY" min="-40" max="40" step="1" value="${fr.bannerY}" />
          </div>
        </div>
      </section>

      <section class="panel-section">
        <div class="section-header">
          <div class="section-title">个人资料与成分坑单</div>
        </div>
        <div class="field">
          <label>昵称</label>
          <input type="text" id="frNick" value="${escapeAttr(fr.nickname)}" />
        </div>
        <div class="field">
          <label>坐标 / 属性 / MBTI</label>
          <input type="text" id="frMeta" value="${escapeAttr(fr.meta)}" />
        </div>
        <div class="field">
          <label>个人签名</label>
          <input type="text" id="frSig" value="${escapeAttr(fr.signature)}" />
        </div>
        <div class="field">
          <label>成分 / 坑单标签（逗号或空格分隔）</label>
          <input type="text" id="frFandoms" value="${escapeAttr(fr.fandoms)}" />
        </div>
        <div class="field">
          <label>偏好 / 扩列要求</label>
          <textarea id="frLikes">${escapeAttr(fr.likes)}</textarea>
        </div>
        <div class="field">
          <label>雷点 / 避雷说明（高亮展示）</label>
          <textarea id="frDislikes">${escapeAttr(fr.dislikes)}</textarea>
        </div>
        <div class="field">
          <label>联系方式 / ID（可选）</label>
          <input type="text" id="frContact" value="${escapeAttr(fr.contact)}" />
        </div>
        <div class="toggle-row">
          <label class="checkbox-label"><input type="checkbox" id="frShowContact" ${fr.showContact ? "checked" : ""} /> 显示联系方式栏</label>
        </div>
      </section>
    `;

    const bind = (id, key) => {
      document.getElementById(id).addEventListener("input", (e) => {
        fr[key] = e.target.value;
        scheduleRender();
      });
    };
    document.getElementById("frAspect").addEventListener("change", (e) => {
      fr.aspect = e.target.value;
      scheduleRender();
    });
    bind("frNick", "nickname");
    bind("frMeta", "meta");
    bind("frSig", "signature");
    bind("frFandoms", "fandoms");
    bind("frLikes", "likes");
    bind("frDislikes", "dislikes");
    bind("frContact", "contact");

    document.getElementById("frShowContact").addEventListener("change", (e) => {
      fr.showContact = e.target.checked;
      scheduleRender();
    });
    document.getElementById("frAvZoom").addEventListener("input", (e) => {
      fr.avatarZoom = parseFloat(e.target.value);
      document.getElementById("valAvZoom").textContent = Math.round(fr.avatarZoom * 100) + "%";
      scheduleRender();
    });
    document.getElementById("frBnY").addEventListener("input", (e) => {
      fr.bannerY = parseInt(e.target.value, 10);
      document.getElementById("valBnY").textContent = fr.bannerY + "%";
      scheduleRender();
    });

    const inputAv = document.getElementById("inputAvatar");
    document.getElementById("btnUploadAvatar").addEventListener("click", () => inputAv.click());
    inputAv.addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      fr.avatar = await readFileAsDataUrl(f);
      scheduleRender();
      showToast("头像已更新");
    });

    const inputBn = document.getElementById("inputBanner");
    document.getElementById("btnUploadBanner").addEventListener("click", () => inputBn.click());
    inputBn.addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      fr.banner = await readFileAsDataUrl(f);
      scheduleRender();
      showToast("顶部头图已更新");
    });
  }

  // ============================================================
  // MODE 3 FORM: COMMISSION SHEET (画师约稿价目表)
  // ============================================================
  function renderCommissionForm() {
    const cm = state.commission;
    formContainer.innerHTML = `
      <section class="panel-section">
        <div class="section-header">
          <div class="section-title">画师 / 工作室信息</div>
        </div>
        <p class="demo-ai-note">🖼️ ${AI_DEMO_NOTE}</p>
        <div class="field-row">
          <div class="field">
            <label>画师 / 工作室名称</label>
            <input type="text" id="cmStudio" value="${escapeAttr(cm.studioName)}" />
          </div>
          <div class="field">
            <label>接稿状态徽章</label>
            <select id="cmStatus">
              <option value="OPEN" ${cm.status === "OPEN" ? "selected" : ""}>接稿中 OPEN</option>
              <option value="WAITLIST" ${cm.status === "WAITLIST" ? "selected" : ""}>排单中 WAITLIST</option>
              <option value="CLOSED" ${cm.status === "CLOSED" ? "selected" : ""}>暂不接稿 CLOSED</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>一句话简介</label>
          <input type="text" id="cmIntro" value="${escapeAttr(cm.intro)}" />
        </div>
      </section>

      <section class="panel-section">
        <div class="section-header">
          <div class="section-title">约稿档位卡片 <span class="section-badge">${cm.tiers.length} / 6 项</span></div>
          ${cm.tiers.length < 6 ? '<button class="btn btn-sm btn-soft" id="btnAddTier">+ 新增档位</button>' : ""}
        </div>
        <div id="tierList">
          ${cm.tiers.map((t, i) => `
            <div class="tier-item">
              <div class="tier-item-head">
                <span class="tier-item-title">档位 0${i + 1}</span>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-sm" data-tthumb="${i}">更换例图</button>
                  <input type="file" class="hidden-input" data-tfile="${i}" accept="image/*" />
                  ${cm.tiers.length > 2 ? '<button class="btn btn-sm btn-danger" data-tdel="' + i + '">删除</button>' : ""}
                </div>
              </div>
              <div class="field-row">
                <div class="field"><label>稿件类型</label><input type="text" data-tkey="name" data-tidx="${i}" value="${escapeAttr(t.name)}" /></div>
                <div class="field"><label>价格</label><input type="text" data-tkey="price" data-tidx="${i}" value="${escapeAttr(t.price)}" /></div>
              </div>
              <div class="field-row">
                <div class="field"><label>工期</label><input type="text" data-tkey="turnaround" data-tidx="${i}" value="${escapeAttr(t.turnaround)}" /></div>
                <div class="field"><label>简短说明</label><input type="text" data-tkey="desc" data-tidx="${i}" value="${escapeAttr(t.desc)}" /></div>
              </div>
            </div>
          `).join("")}
        </div>
      </section>

      <section class="panel-section">
        <div class="section-header">
          <div class="section-title">约稿流程与须知</div>
        </div>
        <div class="field">
          <label>约稿流程（用 → 分隔，最多 5 步）</label>
          <input type="text" id="cmSteps" value="${escapeAttr(cm.steps)}" />
        </div>
        <div class="field">
          <label>约稿须知 / 商用倍率</label>
          <textarea id="cmNotice">${escapeAttr(cm.notice)}</textarea>
        </div>
      </section>
    `;

    document.getElementById("cmStudio").addEventListener("input", (e) => { cm.studioName = e.target.value; scheduleRender(); });
    document.getElementById("cmStatus").addEventListener("change", (e) => { cm.status = e.target.value; scheduleRender(); });
    document.getElementById("cmIntro").addEventListener("input", (e) => { cm.intro = e.target.value; scheduleRender(); });
    document.getElementById("cmSteps").addEventListener("input", (e) => { cm.steps = e.target.value; scheduleRender(); });
    document.getElementById("cmNotice").addEventListener("input", (e) => { cm.notice = e.target.value; scheduleRender(); });

    const btnAdd = document.getElementById("btnAddTier");
    if (btnAdd) {
      btnAdd.addEventListener("click", () => {
        if (cm.tiers.length >= 6) return;
        cm.tiers.push({
          id: "t" + Date.now(),
          name: "新增约稿档位",
          price: "¥128",
          turnaround: "5-7天",
          desc: "支持自定义动作与配色需求",
          thumb: DEMO_COMM_THUMBS.bust
        });
        renderCommissionForm();
        scheduleRender();
      });
    }

    formContainer.querySelectorAll("input[data-tkey]").forEach((el) => {
      el.addEventListener("input", (e) => {
        const idx = parseInt(el.dataset.tidx, 10);
        cm.tiers[idx][el.dataset.tkey] = e.target.value;
        scheduleRender();
      });
    });

    formContainer.querySelectorAll("button[data-tdel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        cm.tiers.splice(parseInt(btn.dataset.tdel, 10), 1);
        renderCommissionForm();
        scheduleRender();
      });
    });

    formContainer.querySelectorAll("button[data-tthumb]").forEach((btn) => {
      const idx = btn.dataset.tthumb;
      const fileInput = formContainer.querySelector('input[data-tfile="' + idx + '"]');
      btn.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        cm.tiers[parseInt(idx, 10)].thumb = await readFileAsDataUrl(f);
        scheduleRender();
        showToast("档位例图已更新");
      });
    });
  }

  function renderCurrentModeForm() {
    document.querySelectorAll(".mode-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === state.mode);
    });
    if (state.mode === "oc") renderOCForm();
    else if (state.mode === "friend") renderFriendForm();
    else renderCommissionForm();
  }

  // Export High-Res PNG (1x or 2x)
  async function exportPng(scale) {
    const off = document.createElement("canvas");
    await renderCard(off, state, scale);
    const dataUrl = off.toDataURL("image/png");
    const filename = buildExportFilename(scale);

    // Trigger download
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // On touch/narrow screens, also open fallback modal so iOS/Android users can long-press save
    if (window.innerWidth <= 960) {
      const modal = document.getElementById("exportModal");
      document.getElementById("exportModalImg").src = dataUrl;
      const dl = document.getElementById("exportModalDownload");
      dl.href = dataUrl;
      dl.download = filename;
      modal.classList.add("open");
    }
    showToast("已导出 " + off.width + "×" + off.height + " 高清 PNG！");
    return { width: off.width, height: off.height, filename, dataUrl };
  }

  // v2.1 smart export filename: {模式名}_{角色/昵称/画室名}_{YYYYMMDD}[_1x].png
  function sanitizeFilenamePart(str, fallback) {
    let t = String(str == null ? "" : str)
      .replace(/[\\/:*?"<>|#%&{}$!'@+`=;\[\]\u0000-\u001f\u007f]/g, "")
      .replace(/\s+/g, "_")
      .replace(/^[._]+|[._]+$/g, "");
    if (t.length > 40) t = t.slice(0, 40);
    return t || fallback;
  }

  function todayStamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return String(d.getFullYear()) + p(d.getMonth() + 1) + p(d.getDate());
  }

  function buildExportFilename(scale) {
    const modeLabel = state.mode === "oc" ? "OC设定卡" : (state.mode === "friend" ? "二次元扩列条" : "画师约稿价目表");
    const raw = state.mode === "oc" ? state.oc.name : (state.mode === "friend" ? state.friend.nickname : state.commission.studioName);
    const who = sanitizeFilenamePart(raw, state.mode === "oc" ? "未命名角色" : (state.mode === "friend" ? "未命名同好" : "示例画室"));
    return modeLabel + "_" + who + "_" + todayStamp() + (scale === 1 ? "_1x" : "") + ".png";
  }

  // Save / Load Archive JSON
  const IMAGE_KEYS = { oc: ["portrait"], friend: ["avatar", "banner"], commission: [] };

  function downloadJson(payload, filename) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function saveJsonArchive(textOnly) {
    const payload = {
      version: "2.1",
      mode: state.mode,
      theme: state.theme,
      oc: state.oc,
      friend: state.friend,
      commission: state.commission
    };
    let suffix = "";
    if (textOnly) {
      // Drop embedded image data so the archive stays small
      payload.oc = deepClone(state.oc);
      payload.friend = deepClone(state.friend);
      payload.commission = deepClone(state.commission);
      delete payload.oc.portrait;
      delete payload.friend.avatar;
      delete payload.friend.banner;
      if (Array.isArray(payload.commission.tiers)) {
        payload.commission.tiers = payload.commission.tiers.map((t) => {
          const c = Object.assign({}, t);
          delete c.thumb;
          return c;
        });
      }
      payload.imagesOmitted = true;
      suffix = "_仅文字";
    }
    downloadJson(payload, "OC卡片档案_" + state.mode + suffix + "_" + todayStamp() + ".json");
    showToast(textOnly ? "已保存仅文字配置（不含图片）" : "档案 JSON 已保存");
  }

  // Wire up Topbar & Mobile Tabs
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      renderCurrentModeForm();
      scheduleRender();
    });
  });

  document.querySelectorAll(".mobile-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.mview;
      workspace.dataset.mobileView = view;
      document.querySelectorAll(".mobile-tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      if (view === "preview") scheduleRender();
    });
  });

  document.getElementById("btnLoadDemo").addEventListener("click", () => {
    const preset = DEMO_PRESETS[state.mode];
    if (!preset) return;
    state.theme = preset.theme;
    state[state.mode] = deepClone(preset[state.mode]);
    renderThemeGrid();
    renderCurrentModeForm();
    scheduleRender();
    showToast("已恢复当前模式的内置示例");
  });

  document.getElementById("btnExport2x").addEventListener("click", () => exportPng(2));
  document.getElementById("btnExport2xAlt").addEventListener("click", () => exportPng(2));
  document.getElementById("btnExport1x").addEventListener("click", () => exportPng(1));
  document.getElementById("btnSaveJson").addEventListener("click", () => saveJsonArchive(false));
  document.getElementById("btnSaveJsonText").addEventListener("click", () => saveJsonArchive(true));

  const jsonInput = document.getElementById("jsonFileInput");
  document.getElementById("btnLoadJson").addEventListener("click", () => jsonInput.click());
  jsonInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
      showToast("文件读取失败，请重新选择档案");
      jsonInput.value = "";
    };
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an archive object");
        const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
        if (!isObj(parsed.oc) && !isObj(parsed.friend) && !isObj(parsed.commission) && !parsed.mode) {
          throw new Error("no recognizable archive data");
        }
        if (["oc", "friend", "commission"].includes(parsed.mode)) state.mode = parsed.mode;
        if (typeof parsed.theme === "string" && THEMES.some((t) => t.id === parsed.theme)) state.theme = parsed.theme;
        // Merge onto demo defaults; missing images (text-only archives) fall back to the built-in demo art
        if (isObj(parsed.oc)) state.oc = Object.assign(deepClone(DEMO_PRESETS.oc.oc), parsed.oc);
        if (isObj(parsed.friend)) state.friend = Object.assign(deepClone(DEMO_PRESETS.friend.friend), parsed.friend);
        if (isObj(parsed.commission)) {
          const merged = Object.assign(deepClone(DEMO_PRESETS.commission.commission), parsed.commission);
          const demoTiers = DEMO_PRESETS.commission.commission.tiers;
          if (!Array.isArray(merged.tiers) || !merged.tiers.length) merged.tiers = deepClone(demoTiers);
          merged.tiers = merged.tiers.slice(0, 6).map((t, i) => {
            const base = deepClone(demoTiers[i % demoTiers.length]);
            const tier = isObj(t) ? Object.assign(base, t) : base;
            if (!tier.thumb) tier.thumb = demoTiers[i % demoTiers.length].thumb;
            return tier;
          });
          state.commission = merged;
        }
        // Guard numeric fields that sliders / renderer expect
        const num = (obj, key, def) => { const v = Number(obj[key]); obj[key] = Number.isFinite(v) ? v : def; };
        num(state.oc, "portraitZoom", 1); num(state.oc, "portraitX", 0); num(state.oc, "portraitY", 0);
        num(state.friend, "avatarZoom", 1); num(state.friend, "bannerY", 0);
        if (!Array.isArray(state.oc.palette) || state.oc.palette.length < 5) state.oc.palette = deepClone(DEMO_PRESETS.oc.oc.palette);
        if (!Array.isArray(state.oc.radar) || state.oc.radar.length !== 6) state.oc.radar = deepClone(DEMO_PRESETS.oc.oc.radar);
        if (!state.oc.portrait) state.oc.portrait = DEMO_PRESETS.oc.oc.portrait;
        if (!state.friend.avatar) state.friend.avatar = DEMO_PRESETS.friend.friend.avatar;
        if (!state.friend.banner) state.friend.banner = DEMO_PRESETS.friend.friend.banner;
        renderThemeGrid();
        renderCurrentModeForm();
        scheduleRender();
        showToast(parsed.imagesOmitted ? "档案读取成功（仅文字配置，图片已使用内置示例图）" : "档案读取成功！");
      } catch (err) {
        console.warn("Archive load failed:", err);
        showToast("档案格式无效或文件已损坏，请选择本工具保存的 JSON 档案");
      }
      jsonInput.value = "";
    };
    try {
      reader.readAsText(file, "utf-8");
    } catch (err) {
      showToast("文件读取失败，请重新选择档案");
    }
  });

  document.getElementById("btnCloseModal").addEventListener("click", () => {
    document.getElementById("exportModal").classList.remove("open");
  });
  document.getElementById("exportModal").addEventListener("click", (e) => {
    if (e.target.id === "exportModal") e.target.classList.remove("open");
  });

  // Expose minimal test hook for automated verification
  window.__OC_STUDIO__ = {
    getState: () => state,
    setMode: (m) => { state.mode = m; renderCurrentModeForm(); return renderCard(canvas, state, 1); },
    setTheme: (t) => { state.theme = t; renderThemeGrid(); return renderCard(canvas, state, 1); },
    renderNow: (scale) => renderCard(canvas, state, scale || 1),
    loadOCPreset: (key) => {
      const p = DEMO_OC_PRESETS[key];
      if (!p) return;
      state.mode = "oc";
      state.theme = p.theme;
      state.oc = deepClone(p.oc);
      renderThemeGrid();
      renderCurrentModeForm();
      return renderCard(canvas, state, 1);
    },
    exportPng,
    buildExportFilename,
    saveJsonArchive
  };

  // Init
  renderThemeGrid();
  renderCurrentModeForm();
  scheduleRender();
})();
