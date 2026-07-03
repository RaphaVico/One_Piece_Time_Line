// app.js
const fetchTimelineData = async () => {
  try {
    const res = await fetch('./data/timeline.json');
    if (!res.ok) throw new Error('Falha HTTP ao carregar os dados.');
    return await res.json();
  } catch (error) {
    console.error('Request error:', error);
    return { events: [] };
  }
};


const CONFIG = {
  ySpacing: 350,
  xSpacing: 380,
  startX: 120,
  startY: 120
};

class TimelineVisualizer {
  constructor() {
    this.data = [];
    this.container = document.getElementById('events-container');
    this.svg = document.getElementById('timeline-svg');
    this.timelineDiv = document.getElementById('timeline');
    this.zoomLevel = 1;
    this.branches = new Map();
    this.nodesPositions = {};
    this.boundResize = false;
    this.initZoomControls();
  }
  
  updateData(newData, branchConfigs, activeBranch) {
    this.data = newData;
    this.branches.clear();
    this.nodesPositions = {};
    this.initBranches(branchConfigs, activeBranch);
    this.render();
    
    if (!this.boundResize) {
      let resizeTimer;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => this.render(), 100);
      });
      this.boundResize = true;
    }
  }

  initZoomControls() {
    const btnIn = document.getElementById('zoom-in');
    const btnOut = document.getElementById('zoom-out');
    const btnReset = document.getElementById('zoom-reset');

    if(btnIn) btnIn.addEventListener('click', () => this.setZoom(this.zoomLevel + 0.1));
    if(btnOut) btnOut.addEventListener('click', () => this.setZoom(this.zoomLevel - 0.1));
    if(btnReset) btnReset.addEventListener('click', () => this.setZoom(1));
  }

  setZoom(level) {
    this.zoomLevel = Math.max(0.2, Math.min(level, 3)); 
    this.timelineDiv.style.zoom = this.zoomLevel;
    
    const btnReset = document.getElementById('zoom-reset');
    if(btnReset) btnReset.textContent = `${Math.round(this.zoomLevel * 100)}%`;
  }

  initBranches(branchConfigs, activeBranch) {
    let colIndex = 0;
    
    if (branchConfigs && branchConfigs[activeBranch]) {
      this.branches.set(activeBranch, { col: colIndex++, color: branchConfigs[activeBranch].color });
    } else {
      this.branches.set(activeBranch, { col: colIndex++, color: 'var(--accent-color, #38bdf8)' });
    }

    if (branchConfigs) {
      for (const [branch, conf] of Object.entries(branchConfigs)) {
        if (!this.branches.has(branch)) {
          this.branches.set(branch, { col: colIndex++, color: conf.color });
        }
      }
    }
    
    for (const evt of this.data) {
      if (!this.branches.has(evt.branch)) {
        this.branches.set(evt.branch, {
          col: colIndex++,
          color: 'var(--accent-color, #38bdf8)'
        });
      }
    }
  }

  render() {
    this.container.innerHTML = '';
    
    // Avoids Layout Thrashing by manipulating outside or via virtual DOM style updates
    const fragment = document.createDocumentFragment();
    
    this.container.style.minHeight = `${(this.data.length + 1) * CONFIG.ySpacing}px`;
    const totalCols = this.branches.size;
    this.timelineDiv.style.minWidth = `${(totalCols * CONFIG.xSpacing) + CONFIG.startX}px`;

    this.data.forEach((evt, index) => {
      const branchInfo = this.branches.get(evt.branch);
      const x = CONFIG.startX + branchInfo.col * CONFIG.xSpacing;
      const y = CONFIG.startY + index * CONFIG.ySpacing;
      
      this.nodesPositions[evt.id] = { 
        x, y, 
        branch: evt.branch,
        parentBranch: evt.parentBranch || null,
        mergeTo: evt.mergeTo || null 
      };

      this.createCardGroup(evt, x, y, branchInfo.color, fragment);
    });
    
    this.container.appendChild(fragment);
    
    requestAnimationFrame(() => this.drawLines());
  }

  createCardGroup(evt, x, y, color, parent) {
    const group = document.createElement('div');
    group.className = 'event-group';
    group.style.top = `${y}px`;
    group.style.left = `${x}px`;
    
    group.innerHTML = `
      <div class="event-node" style="background-color: ${color}" aria-hidden="true"></div>
      <article class="event-card" id="card-${evt.id}" tabindex="0" style="--card-accent: ${color}" aria-labelledby="${evt.id}-title">
        <header>
          <h3 id="${evt.id}-title">${evt.title}</h3>
          <div class="event-meta">
            <span>Ch. ${evt.chapter}</span><br>
            <span>Ep. ${evt.episode}</span>
          </div>
        </header>
        <div class="location" aria-label="Location">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
          ${evt.location}
        </div>
        <p>${evt.description}</p>
        ${evt.wikiLink ? `<a href="${evt.wikiLink}" class="wiki-link" target="_blank" rel="noopener noreferrer">Visit Wiki 🔗</a>` : ''}
      </article>
    `;
    
    parent.appendChild(group);
  }
  
  drawLines() {
    this.svg.innerHTML = '';
    const containerHeight = this.container.scrollHeight;
    const containerWidth = this.container.scrollWidth;
    
    this.svg.setAttribute('width', containerWidth);
    this.svg.setAttribute('height', containerHeight);

    const branchPaths = {};
    for (const [branchKey] of this.branches) {
      branchPaths[branchKey] = [];
    }

    for (const evt of this.data) {
      const pos = this.nodesPositions[evt.id];
      branchPaths[evt.branch].push({ ...pos, id: evt.id });
    }

    // 1. Straight lines for Branches (descending Y axis)
    for (const [branch, pts] of Object.entries(branchPaths)) {
      if(pts.length > 1) {
        const color = this.branches.get(branch).color;
        let d = `M ${pts[0].x} ${pts[0].y} `;
        for(let i = 1; i < pts.length; i++) {
          d += `L ${pts[i].x} ${pts[i].y} `;
        }
        this.addSvgPath(d, color);
      }
    }

    // 2. S-curves for sub-plot creation and Merges
    for (const evt of this.data) {
      const pos = this.nodesPositions[evt.id];
      const color = this.branches.get(evt.branch).color;
      
      if (evt.parentBranch) {
        const parentEvt = this.findPreviousEvent(evt, evt.parentBranch);
        if (parentEvt) {
          const parentPos = this.nodesPositions[parentEvt.id];
          this.addCurve(parentPos, pos, color);
        }
      }

      if (evt.mergeTo) {
        const mergeEvt = this.findNextEvent(evt, evt.mergeTo);
        if (mergeEvt) {
           const mergePos = this.nodesPositions[mergeEvt.id];
           // A linha de união deve manter a cor da branch que está acabando, e não adotar prematuramente a cor do destino
           this.addCurve(pos, mergePos, color, true);
        }
      }
    }
  }

  findPreviousEvent(currentEvt, branchName) {
    const idx = this.data.findIndex(e => e.id === currentEvt.id);
    for (let i = idx - 1; i >= 0; i--) {
      if (this.data[i].branch === branchName) return this.data[i];
    }
    return null;
  }

  findNextEvent(currentEvt, branchName) {
    const idx = this.data.findIndex(e => e.id === currentEvt.id);
    for (let i = idx + 1; i < this.data.length; i++) {
      if (this.data[i].branch === branchName) return this.data[i];
    }
    return null;
  }
  
  addCurve(pt1, pt2, color, isMerge = false) {
    const flex = 100;
    const ctrlY1 = isMerge ? pt1.y + flex : pt1.y + (pt2.y - pt1.y) * 0.7;
    const ctrlY2 = isMerge ? pt2.y - (pt2.y - pt1.y) * 0.7 : pt2.y - flex;
    
    const d = `M ${pt1.x} ${pt1.y} C ${pt1.x} ${ctrlY1}, ${pt2.x} ${ctrlY2}, ${pt2.x} ${pt2.y}`;
    this.addSvgPath(d, color, true);
  }

  addSvgPath(d, color, isDashed = false) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', '4');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-linecap', 'round');
    if (isDashed) {
      path.setAttribute('stroke-dasharray', '8 8');
      path.setAttribute('opacity', '0.7');
    }
    this.svg.appendChild(path);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const themeToggle = document.getElementById('theme-toggle');
  
  if (themeToggle) {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
      document.body.classList.add('theme-light');
      themeToggle.textContent = '🌙 Dark Theme';
    }

    themeToggle.addEventListener('click', () => {
      document.body.classList.toggle('theme-light');
      const isLight = document.body.classList.contains('theme-light');
      themeToggle.textContent = isLight ? '🌙 Dark Theme' : '☀️ Light Theme';
      localStorage.setItem('theme', isLight ? 'light' : 'dark');
    });
  }

  const payload = await fetchTimelineData();
  if (payload && payload.events && payload.events.length > 0) {
    const branchConfigs = payload.settings?.branches || {};
    let globalActiveBranch = 'all';

    const branchFilter = document.getElementById('branch-filter');
    const jumpBtn = document.getElementById('jump-roger');

    if (branchFilter) {
      const optAll = document.createElement('option');
      optAll.value = 'all';
      optAll.textContent = '👁️ Visão Global (Todas as Linhas)';
      branchFilter.appendChild(optAll);

      for (const [key, conf] of Object.entries(branchConfigs)) {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = conf.name || key;
        branchFilter.appendChild(opt);
      }
      branchFilter.value = 'all';
    }

    const visualizer = new TimelineVisualizer();

    function renderActiveBranch() {
      let filteredEvents = payload.events;

      if (globalActiveBranch !== 'all') {
        const keepIds = new Set();
        for (const evt of payload.events) {
          if (evt.branch === globalActiveBranch) {
            keepIds.add(evt.id);
            if (evt.parentBranch) {
               const idx = payload.events.findIndex(e => e.id === evt.id);
               for(let i = idx-1; i>=0; i--) {
                  if(payload.events[i].branch === evt.parentBranch) {
                     keepIds.add(payload.events[i].id);
                     break;
                  }
               }
            }
            if (evt.mergeTo) {
               const idx = payload.events.findIndex(e => e.id === evt.id);
               for(let i = idx+1; i<payload.events.length; i++) {
                  if(payload.events[i].branch === evt.mergeTo) {
                     keepIds.add(payload.events[i].id);
                     break;
                  }
               }
            }
          }
          else if (evt.mergeTo === globalActiveBranch) {
            keepIds.add(evt.id);
          }
        }
        filteredEvents = payload.events.filter(e => keepIds.has(e.id));
      }

      visualizer.updateData(filteredEvents, branchConfigs, globalActiveBranch === 'all' ? 'main' : globalActiveBranch);
      
      if (jumpBtn) {
         jumpBtn.style.display = (globalActiveBranch === 'all' || globalActiveBranch === 'main') ? 'inline-block' : 'none';
      }
    }

    if (branchFilter) {
       branchFilter.addEventListener('change', (e) => {
         globalActiveBranch = e.target.value;
         renderActiveBranch();
       });
    }

    renderActiveBranch();
    
    if (jumpBtn) {
      jumpBtn.addEventListener('click', () => {
        const rogerEventTitle = document.getElementById('evt-roger-exec-title');
        if (rogerEventTitle) {
           const eventCard = rogerEventTitle.closest('.event-group');
           if(eventCard) {
              eventCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
           }
        }
      });
    }
  }
});
