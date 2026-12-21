// 五个通道的位置由 Blender 的转轴决定。保留 urban 等键名，改右侧的文字和图像路径。
// screen 留空时使用当前图形和 tone。填入本地图片路径后，悬停显示图像本色。
// 推荐 16:9 的 JPG、PNG 或 WebP。示例路径为 './assets/artwork/new-work.webp'。
// cover 指详情封面。只有填写 link 和 action 的项目会显示继续浏览的链接。
window.xerionWorks = {
  urban: {
    title: 'Urban Acupuncture',
    tone: '#ffb609',
    screen: '',
    cover: './assets/covers/cover_urban.jpg',
    category: 'Spatial installation',
    brief: 'A modular installation for overlooked spaces in dense cities. Its folding structure opens a place for office workers to pause, meet and spend time on the street.',
    embed: '../Urban%20Acupuncture/web-review/index.html?v=opening-orbit&embed=studio#structure'
  },
  dodeca: {
    title: 'Dodeca-Lab',
    tone: '#ff354d',
    screen: '',
    cover: './assets/covers/cover_dodeca.jpg',
    category: 'Physical computing',
    brief: 'An Arduino-based tactile installation for autistic children. A set of playful, adaptive surfaces invites the children to explore touch at their own pace.'
  },
  tessera: {
    title: 'Tessera Nomad',
    tone: '#986c5e',
    screen: './tessera/screen.webp',
    cover: './tessera/cover.webp',
    category: 'Mobile product & interaction design',
    brief: 'A studio exchange for digital nomads, designed with artists at Fabrika Tbilisi. Try both sides of a collaboration or book a week in the city.',
    embed: './tessera/index.html?embed=studio'
  },
  yulan: {
    title: 'Yulan Quest',
    tone: '#ff641e',
    screen: '',
    cover: './assets/covers/cover_yulan.jpg',
    category: 'Exhibition & event design',
    brief: 'A spatial interpretation of Hong Kong’s Yulan Festival. Rituals, shared meals and storytelling become a series of encounters linked by a walk through the exhibition.'
  },
  stage: {
    title: 'Stage Studies',
    tone: '#9964ff',
    screen: '',
    category: 'Lighting & material studies',
    brief: 'A study of scale, reflection and stage light. A suspended ring gathers narrow beams around a faceted mask, bringing the rig and its mechanisms into view.',
    cover: '../主视觉资产/审片/01_环形吊挂舞台.png',
    link: '../面具舞台预演/index.html',
    action: 'Open the stage study'
  },
  jiuru: {
    title: 'Life Within the Shell',
    category: 'Architecture thesis',
    tone: '#ca7b45',
    cover: '../Life%20Within%20the%20Shell/web/folio/model-court.webp',
    brief: 'Makers’ Centre, Wuhan · 2026',
    link: '../Life%20Within%20the%20Shell/web/index.html',
    action: 'View gallery'
  }
};
