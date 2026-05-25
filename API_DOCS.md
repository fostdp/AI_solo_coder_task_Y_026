# 蝉鸣同步模拟系统 API 文档 v1.0.0

## 概述

本系统提供蝉鸣合唱同步模拟的后端API服务，支持频率自适应采样、数据记录、统计查询等功能。

---

## 基础信息

- **Base URL**: `http://localhost:3000/api`
- **Content-Type**: `application/json`
- **字符编码**: UTF-8

---

## 数据结构定义

### OscillatorState (振子状态)

| 字段 | 类型 | 说明 |
|------|------|------|
| phase | number | 相位 (0 ~ 2π) |
| amplitude | number | 振幅 (0 ~ 1) |
| frequency | number | 当前鸣叫频率 (Hz) |
| isCalling | boolean | 是否正在鸣叫 |
| speciesId | string | 蝉种ID |

### SimulationData (模拟数据记录)

| 字段 | 类型 | 说明 |
|------|------|------|
| timestamp | number | 记录时间戳 (ms) |
| temperature | number | 环境温度 (°C) |
| lightIntensity | number | 光照强度 (0-100%) |
| couplingStrength | number | 耦合强度 |
| syncLevel | number | 同步度 (0-100%) |
| score | number | 得分 |
| cicadaCount | number | 蝉数量 |
| averageFrequency | number | 平均频率 (Hz) |
| sampleRate | number | 采样率 (Hz) |
| speciesId | string | 当前蝉种ID |
| phases | number[] | 所有振子相位数组 |
| amplitudes | number[] | 所有振子振幅数组 |

### SessionInfo (会话信息)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string | 会话ID |
| start_time | number | 开始时间戳 |
| end_time | number | 结束时间戳 |
| duration | number | 持续时间 (秒) |
| avg_sync_level | number | 平均同步度 |
| max_sync_level | number | 最高同步度 |
| avg_sample_rate | number | 平均采样率 |
| max_frequency | number | 最高频率 |

---

## API 端点

### 1. 健康检查

**GET** `/api/health`

检查服务器运行状态。

**响应示例**:
```json
{
    "status": "healthy",
    "timestamp": 1620000000000,
    "uptime": 3600.5,
    "memory": 45.2,
    "version": "1.0.0"
}
```

---

### 2. 采样配置查询

**GET** `/api/sampling/config`

获取频率自适应采样的配置参数。

**响应示例**:
```json
{
    "config": {
        "minSampleRate": 5,
        "maxSampleRate": 100,
        "nyquistFactor": 2.5,
        "baseSampleRate": 10,
        "freqSmoothingFactor": 0.3
    },
    "description": "频率自适应采样配置",
    "calculation": "采样率 = max(10Hz, min(100Hz, 频率 × 2.5))"
}
```

---

### 3. 采样率计算

**POST** `/api/sampling/calculate`

根据当前频率计算推荐的采样率。

**请求体**:
```json
{
    "frequency": 8.5,
    "history": [7.2, 7.8, 8.1]
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| frequency | number | 是 | 当前鸣叫频率 (Hz) |
| history | number[] | 否 | 历史频率数据，用于平滑计算 |

**响应示例**:
```json
{
    "frequency": 8.5,
    "sampleRate": 21.25,
    "sampleIntervalMs": 47,
    "nyquistFrequency": 10.625,
    "meetsNyquist": true
}
```

---

### 4. 数据重采样

**POST** `/api/sampling/resample`

对已有的记录数据进行重采样，压缩数据量。

**请求体**:
```json
{
    "data": [...],
    "targetSampleRate": 20
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| data | SimulationData[] | 是 | 原始数据数组 |
| targetSampleRate | number | 否 | 目标采样率，默认20Hz |

**响应示例**:
```json
{
    "originalCount": 1000,
    "resampledCount": 450,
    "compressionRatio": "55.0%",
    "data": [...]
}
```

---

### 5. 保存模拟记录

**POST** `/api/record`

保存一次模拟会话的完整记录。

**请求体**:
```json
[
    {
        "timestamp": 1620000000000,
        "temperature": 25,
        "lightIntensity": 75,
        "couplingStrength": 2,
        "syncLevel": 45.5,
        "score": 1000,
        "cicadaCount": 20,
        "averageFrequency": 4.2,
        "sampleRate": 10.5,
        "speciesId": "meimuna",
        "phases": [0.1, 0.5, ...],
        "amplitudes": [0.8, 0.3, ...]
    },
    ...
]
```

**响应示例**:
```json
{
    "success": true,
    "sessionId": "session_abc123def456",
    "recordCount": 1000
}
```

---

### 6. 获取会话列表

**GET** `/api/sessions`

获取所有历史模拟会话列表。

**查询参数**:
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| limit | number | 否 | 返回数量限制，默认50 |
| offset | number | 否 | 偏移量，默认0 |

**响应示例**:
```json
[
    {
        "id": "session_abc123",
        "start_time": 1620000000000,
        "end_time": 1620000300000,
        "duration": 300,
        "avg_sync_level": 65.5,
        "max_sync_level": 92.3,
        "avg_sample_rate": 15.2,
        "max_frequency": 6.8
    },
    ...
]
```

---

### 7. 获取会话详细记录

**GET** `/api/recordings/:sessionId`

获取指定会话的所有时间点记录。

**路径参数**:
| 参数 | 类型 | 说明 |
|------|------|------|
| sessionId | string | 会话ID |

**响应示例**:
```json
[
    {
        "id": 1,
        "session_id": "session_abc123",
        "timestamp": 1620000000000,
        "temperature": 25,
        "light_intensity": 75,
        "coupling_strength": 2,
        "sync_level": 45.5,
        "score": 1000,
        "cicada_count": 20,
        "average_frequency": 4.2,
        "sample_rate": 10.5
    },
    ...
]
```

---

### 8. 获取统计信息

**GET** `/api/stats`

获取系统整体统计信息。

**响应示例**:
```json
{
    "total_sessions": 156,
    "avg_duration": 245.5,
    "avg_max_sync": 78.2,
    "highest_sync": 99.1,
    "avg_sample_rate": 14.8,
    "max_frequency_recorded": 8.5
}
```

---

### 9. 删除会话

**DELETE** `/api/sessions/:sessionId`

删除指定会话及其所有记录。

**路径参数**:
| 参数 | 类型 | 说明 |
|------|------|------|
| sessionId | string | 会话ID |

**响应示例**:
```json
{
    "success": true,
    "message": "会话已删除"
}
```

---

## 蝉种配置

系统内置6种真实蝉种配置：

| ID | 名称 | 基频(Hz) | 谐波数 | 说明 |
|----|------|----------|--------|------|
| meimuna | 黑蚱蝉 | 440 | 5 | 最常见的蝉种 |
| cryptotympana | 红蝉 | 350 | 6 | 体型较大，叫声深沉 |
| graptopsaltria | 蟪蛄 | 550 | 4 | 小型蝉，叫声高而短促 |
| leptosemia | 春蝉 | 480 | 3 | 早春出现，叫声轻柔 |
| tanna | 蛁蟟 | 600 | 7 | 叫声如铃铛般清脆 |
| oriental | 寒蝉 | 380 | 4 | 晚秋出现，叫声凄凉 |

---

## 亮度限制算法说明

### 多层亮度保护机制

系统采用四层亮度限制算法，防止同步时画面过亮闪烁：

1. **总发光强度限制**：计算所有振子总振幅，超过阈值时按比例衰减
2. **同步度衰减**：同步度>70%时开始衰减，同步度越高衰减越强
3. **闪烁频率限制**：检测每秒闪烁次数，超过8次时额外衰减
4. **平滑过渡**：使用10帧历史数据做指数平滑，避免亮度突变

### 算法公式

```
总亮度衰减 = min(1, 最大总强度 × 蝉数量 / 总振幅)
同步度衰减 = 0.95 - (同步度 - 70) / 30 × 0.55
闪烁衰减 = 闪烁次数 > 8 ? 0.6 : 1
瞬时衰减 = min(总亮度衰减, 同步度衰减, 闪烁衰减)
最终亮度 = 平滑(瞬时衰减)  // 使用0.15平滑系数
```

---

## 前端配置

前端亮度限制可通过以下参数调整：

```javascript
brightnessConfig: {
    MAX_TOTAL_GLOW_INTENSITY: 0.35,    // 最大总发光强度
    PER_OSCILLATOR_MAX_GLOW: 0.8,       // 单只最大亮度
    SYNC_THRESHOLD: 70,                 // 开始衰减的同步度
    SYNC_DAMPING_START: 0.95,           // 衰减起始值
    SYNC_DAMPING_END: 0.4,              // 衰减终值
    BRIGHTNESS_SMOOTHING: 0.15,         // 平滑系数
    MAX_FLASH_FREQUENCY: 8,             // 最大闪烁频率
    FLASH_DAMPING: 0.6                  // 高频闪烁衰减
}
```

---

## 错误处理

所有API错误返回格式统一：

```json
{
    "error": "错误描述信息"
}
```

常见HTTP状态码：
- `200` - 成功
- `400` - 请求参数错误
- `404` - 资源不存在
- `500` - 服务器内部错误

---

## 示例代码

### JavaScript 客户端示例

```javascript
// 计算采样率
async function calculateSampleRate(frequency) {
    const response = await fetch('/api/sampling/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ frequency })
    });
    return await response.json();
}

// 保存记录
async function saveRecord(data) {
    const response = await fetch('/api/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    return await response.json();
}
```

### Python 客户端示例

```python
import requests

def calculate_sample_rate(frequency):
    response = requests.post(
        'http://localhost:3000/api/sampling/calculate',
        json={'frequency': frequency}
    )
    return response.json()

def save_records(records):
    response = requests.post(
        'http://localhost:3000/api/record',
        json=records
    )
    return response.json()
```
