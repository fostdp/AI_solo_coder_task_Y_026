# 🦗 蝉鸣合唱同步模拟系统

基于Kuramoto耦合振子模型的蝉鸣同步实验平台，支持频率自适应采样和多层亮度保护机制。

## ✨ 核心特性

- 🎵 **6种真实蝉种配置**：黑蚱蝉、红蝉、蟪蛄、春蝉、蛁蟟、寒蝉
- 📡 **频率自适应采样**：根据鸣叫频率自动调整采样率，满足奈奎斯特准则
- 🌟 **四层亮度保护**：防止同步时画面过亮闪烁，保护眼睛
- 🔊 **Web Audio合成**：实时生成蝉鸣音效，支持独立音频控制
- 📊 **数据持久化**：SQLite数据库存储模拟记录，支持回放和分析
- 🌡️ **温度阈值控制**：≤5°C蝉停止活动，5-10°C渐强过渡
- 🎨 **Canvas可视化**：实时渲染树林场景，蝉同步发光效果

---

## 🚀 快速开始

### 方式一：一键启动（推荐）

**Windows**:
```bash
双击运行 start.bat
```

**Linux/Mac**:
```bash
chmod +x start.sh
./start.sh
```

### 方式二：手动启动

```bash
# 1. 安装依赖
npm install

# 2. 启动服务
npm start

# 3. 打开浏览器访问
# http://localhost:3000/index.html
```

---

## ⚙️ 配置说明

### 环境变量配置

复制 `.env.example` 为 `.env` 并修改参数：

```bash
# 服务器配置
PORT=3000
NODE_ENV=development

# 采样配置
MIN_SAMPLE_RATE=5
MAX_SAMPLE_RATE=100
NYQUIST_FACTOR=2.5
BASE_SAMPLE_RATE=10

# 亮度限制配置
MAX_TOTAL_GLOW_INTENSITY=0.35
PER_OSCILLATOR_MAX_GLOW=0.8
SYNC_THRESHOLD=70
```

### 蝉种配置

系统内置6种真实蝉种，可通过前端下拉框切换：

| ID | 名称 | 基频 | 特点 |
|----|------|------|------|
| meimuna | 黑蚱蝉 | 440Hz | 响亮持续，最常见 |
| cryptotympana | 红蝉 | 350Hz | 深沉有力 |
| graptopsaltria | 蟪蛄 | 550Hz | 高而短促 |
| leptosemia | 春蝉 | 480Hz | 轻柔动听 |
| tanna | 蛁蟟 | 600Hz | 如铃铛般清脆 |
| oriental | 寒蝉 | 380Hz | 凄凉悲切 |

---

## 🔧 部署方式

### 1. PM2 生产部署

```bash
# 安装PM2
npm install -g pm2

# 启动应用
npm run pm2:start

# 查看日志
npm run pm2:logs

# 重启/停止
npm run pm2:restart
npm run pm2:stop
```

### 2. Docker 部署

```bash
# 构建镜像
npm run docker:build

# 启动容器
npm run docker:up

# 停止容器
npm run docker:down
```

### 3. docker-compose 完整部署

```bash
# 启动所有服务（含Nginx）
docker-compose up -d

# 查看状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

---

## 📡 API 接口

完整API文档请查看 [API_DOCS.md](./API_DOCS.md)

### 核心接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/health` | 健康检查 |
| GET | `/api/sampling/config` | 采样配置 |
| POST | `/api/sampling/calculate` | 计算采样率 |
| POST | `/api/sampling/resample` | 数据重采样 |
| POST | `/api/record` | 保存模拟记录 |
| GET | `/api/sessions` | 获取会话列表 |
| GET | `/api/recordings/:sessionId` | 获取详细记录 |
| GET | `/api/stats` | 获取统计信息 |
| DELETE | `/api/sessions/:sessionId` | 删除会话 |

---

## 🎯 算法说明

### 频率自适应采样

采样率根据当前鸣叫频率动态调整，满足奈奎斯特采样定理：

```
采样率 = max(基础采样率, 频率 × 奈奎斯特系数)
       = max(10Hz, 频率 × 2.5)
```

**特点**:
- 低频时使用10Hz基础采样率，节省存储空间
- 高频时自动提高采样率，保证信号完整性
- 平滑过渡，避免采样率频繁波动

### 多层亮度保护机制

系统采用四层保护算法，防止同步时画面过亮：

1. **总发光强度限制**：按蝉数量比例限制总亮度
2. **同步度衰减**：同步度>70%时开始衰减，最高衰减至40%
3. **闪烁频率限制**：每秒闪烁>8次时额外衰减60%
4. **平滑过渡**：10帧历史数据的指数平滑，避免突变

```javascript
瞬时衰减 = min(总亮度衰减, 同步度衰减, 闪烁衰减)
最终亮度 = 平滑(瞬时衰减)  // 平滑系数0.15
```

### 温度阈值控制

```
温度 ≤ 5°C：  完全停止，振幅=0
5°C < 温度 < 10°C： 线性过渡，振幅渐增
温度 ≥ 10°C： 正常活动
```

---

## 📊 数据结构

### 模拟记录 (SimulationData)

```javascript
{
  timestamp: number,        // 时间戳 (ms)
  temperature: number,      // 温度 (°C)
  lightIntensity: number,   // 光照强度 (0-100%)
  couplingStrength: number, // 耦合强度
  syncLevel: number,        // 同步度 (0-100%)
  score: number,            // 得分
  cicadaCount: number,      // 蝉数量
  averageFrequency: number, // 平均频率 (Hz)
  sampleRate: number,       // 采样率 (Hz)
  speciesId: string,        // 蝉种ID
  phases: number[],         // 相位数组
  amplitudes: number[]      // 振幅数组
}
```

### 振子状态 (OscillatorState)

```javascript
{
  phase: number,       // 相位 (0-2π)
  amplitude: number,   // 振幅 (0-1)
  frequency: number,   // 当前频率 (Hz)
  isCalling: boolean,  // 是否鸣叫
  speciesId: string    // 蝉种ID
}
```

---

## 🌡️ 环境参数调节

### 温度控制
- **范围**: 0°C - 40°C
- **影响**: 越高鸣叫频率越快
- **阈值**: ≤5°C停止活动，5-10°C渐强

### 光照强度
- **范围**: 0% - 100%
- **影响**: 越强耦合强度越高，同步越快

### 耦合强度
- **范围**: 0 - 4
- **影响**: 值越高振子间影响越强，同步速度越快

---

## 🛠️ 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端可视化 | HTML5 Canvas | 树林场景和振子渲染 |
| 音频引擎 | Web Audio API | 多谐波蝉鸣合成 |
| 后端服务 | Express.js | RESTful API服务 |
| 数据存储 | SQLite3 | 本地持久化存储 |
| 进程管理 | PM2 | 生产环境进程守护 |
| 容器化 | Docker | 容器化部署 |

---

## 📁 项目结构

```
├── index.html          # 前端页面
├── style.css           # 样式文件
├── oscillator.js       # 振子核心逻辑
├── audio-engine.js     # 音频合成引擎
├── simulation.js       # 模拟协调层
├── species-config.js   # 蝉种配置
├── app.js              # 前端应用逻辑
├── server.js           # 后端服务
├── config.js           # 配置加载器
├── .env.example        # 环境变量示例
├── API_DOCS.md         # API文档
├── start.bat           # Windows启动脚本
├── start.sh            # Linux/Mac启动脚本
├── ecosystem.config.js # PM2配置
├── Dockerfile          # Docker镜像配置
├── docker-compose.yml  # Docker Compose配置
└── package.json        # 项目依赖
```

---

## 🔍 开发调试

### 启动开发环境

```bash
# 开发模式
npm run dev

# 生产模式
npm run prod
```

### 查看API接口

```bash
# 健康检查
curl http://localhost:3000/api/health

# 查看采样配置
curl http://localhost:3000/api/sampling/config

# 计算采样率
curl -X POST http://localhost:3000/api/sampling/calculate \
  -H "Content-Type: application/json" \
  -d '{"frequency": 8.5}'
```

---

## 📝 更新日志

### v1.0.0
- ✅ 实现Kuramoto耦合振子模型
- ✅ 添加6种真实蝉种配置
- ✅ 频率自适应采样机制
- ✅ 四层亮度保护算法
- ✅ 温度阈值控制（0-5-10°C）
- ✅ SQLite数据持久化
- ✅ Web Audio多谐波合成
- ✅ 完整的工程化部署配置
- ✅ 详细的API文档

---

## 🤝 贡献

欢迎提交Issue和Pull Request！

---

## 📄 许可证

MIT License
