/**
 * 动作帧精灵图渲染
 *
 * 从一张立绘程序化生成的 9 帧动作（idle×2 / happy / thinking / sleepy /
 * walk×2 / talk×2），按情绪与交互状态切换，做出「有动作」的观感。
 * 真正的分层 PSD / Live2D 模型到位后，直接替换精灵图或走 Live2D 渲染即可。
 */
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { PET_CONFIG } from './blogPetConfig'

const SPRITE = PET_CONFIG.sprite

function resolveSequence({ animate, mood, walking, searching, dialogOpen, action }) {
  if (!animate) return { key: 'idle', frames: [0], fps: 1 }
  // 动作互斥：正在播放的动作优先级最高，mood（困倦/开心/待机轮换）
  // 不能中途抢占，否则摘墨镜途中切到吃鱼/打哈欠看起来像两只小猫
  if (action === 'eating') return { key: 'eating', frames: SPRITE.sequences.eating, fps: SPRITE.fps.eating }
  if (action === 'sunglasses') return { key: 'sunglasses', frames: SPRITE.sequences.sunglasses, fps: SPRITE.fps.sunglasses }
  if (walking) return { key: 'walking', frames: SPRITE.sequences.walking, fps: SPRITE.fps.walking }
  if (action === 'fireworks') return { key: 'look', frames: SPRITE.sequences.look, fps: SPRITE.fps.look }
  if (dialogOpen) return { key: 'talking', frames: SPRITE.sequences.talking, fps: SPRITE.fps.talking }
  if (searching) return { key: 'thinking', frames: SPRITE.sequences.thinking, fps: SPRITE.fps.thinking }
  if (mood === 'sleepy') return { key: 'sleepy', frames: SPRITE.sequences.sleepy, fps: SPRITE.fps.sleepy }
  if (mood === 'happy') return { key: 'happy', frames: SPRITE.sequences.happy, fps: SPRITE.fps.happy }
  if (mood === 'working') return { key: 'working', frames: SPRITE.sequences.working, fps: SPRITE.fps.working }
  if (mood === 'sunglasses') return { key: 'sunglasses', frames: SPRITE.sequences.sunglasses, fps: SPRITE.fps.sunglasses }
  return { key: 'idle', frames: SPRITE.sequences.idle, fps: SPRITE.fps.idle }
}

export function SpritePet({ animate, mood, walking, searching, dialogOpen, action }) {
  const sequence = useMemo(
    () => resolveSequence({ animate, mood, walking, searching, dialogOpen, action }),
    [animate, mood, walking, searching, dialogOpen, action]
  )
  const [step, setStep] = useState(0)
  const preloaded = useRef(false)
  const [srcOk, setSrcOk] = useState(true)

  // 预加载精灵图，避免首帧空白
  useEffect(() => {
    if (preloaded.current || typeof window === 'undefined') return
    preloaded.current = true
    const image = new window.Image()
    image.onerror = () => setSrcOk(false)
    image.src = SPRITE.src
  }, [])

  useEffect(() => {
    setStep(0)
    if (sequence.frames.length < 2) return undefined
    const timer = setInterval(
      () => setStep(prev => (prev + 1) % sequence.frames.length),
      Math.max(80, Math.round(1000 / sequence.fps))
    )
    return () => clearInterval(timer)
  }, [sequence])

  const frameIndex = sequence.frames[step % sequence.frames.length] || 0
  const total = SPRITE.frameCount
  const position = total > 1 ? (frameIndex / (total - 1)) * 100 : 0

  // 摘墨镜帧（20-23）切图时猫体只占格子中部一小块（实测 x 85-234、
  // y 14-207，格子 320x320），格子下方还带了下一行的残片。直接按格子
  // 显示会显得猫变小、脚下有重影。这里对该序列做裁切放大补偿：按猫体
  // 范围放大到与 idle 帧同高（y 8-320）、同基线，残片被裁到画面外。
  // 若日后换上重新切齐的精灵图，删掉这段补偿即可。
  let backgroundSize = `${total * 100}% 100%`
  let backgroundPosition = `${position}% 0`
  if (sequence.key === 'sunglasses' && srcOk) {
    const cell = SPRITE.cellSize // 320
    const cat = { centerX: 159.5, top: 14, bottom: 207 }
    const zoom = (cell - 8) / (cat.bottom - cat.top) // 与 idle 同高
    const bgW = total * cell * zoom
    const bgH = cell * zoom
    // CSS 百分比定位：offset = (容器 - 背景) * p
    const offsetX = cell / 2 - zoom * (frameIndex * cell + cat.centerX)
    const offsetY = cell - zoom * cat.bottom
    const posX = (offsetX / (cell - bgW)) * 100
    const posY = (offsetY / (cell - bgH)) * 100
    backgroundSize = `${total * zoom * 100}% ${zoom * 100}%`
    backgroundPosition = `${posX}% ${posY}%`
  }

  return (
    <span
      role='img'
      aria-label={PET_CONFIG.assetAlt}
      className='blog-pet-sprite'
      data-frame={frameIndex}
      data-sequence={sequence.key}
      style={{
        backgroundImage: `url(${srcOk ? SPRITE.src : '/blog-pet/sprites/catboy-sprites.webp'})`,
        backgroundSize,
        backgroundPosition
      }}
    />
  )
}

export default SpritePet
