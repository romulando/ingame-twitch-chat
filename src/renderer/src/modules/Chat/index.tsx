// Libs
import { cn } from '../../shared/lib'
import { useEffect, useRef, useState } from 'react'
// Components
import { Header } from './components/Header'
import useKickChat from './hooks/useKickChat'
import useYouTubeChat from './hooks/useYouTubeChat'
import { useModel } from './hooks/useModel'
// Assets
import twitchLogo from '../../shared/assets/twitch-logo.png'
import kickLogo from '../../shared/assets/kick-logo.webp'
import youtubeLogo from '../../shared/assets/youtube-logo.png'
// Sounds
import { playAlertSound } from '../../shared/constants/alertSounds'

type AllChats = {
  id: string
  platform: 'twitch' | 'kick' | 'youtube'
  author: {
    name: string
    color: string
  }
  message: {
    text: string
  }
  timestamp: number
}[]

export const Chat = () => {
  const [allChats, setAllChats] = useState<AllChats>([])
  const [now, setNow] = useState(Date.now())
  const [replayAt, setReplayAt] = useState(0)
  const prevCountRef = useRef<number | null>(null)
  const { chat, messagesEndRef, showWindow, processMessageHTML, config } = useModel()
  const { kickChat } = useKickChat()
  const { youtubeChat } = useYouTubeChat()

  const messageDuration = config?.messageDuration ?? 0

  // Função para obter o logo da plataforma
  const getPlatformLogo = (platform: string) => {
    switch (platform) {
      case 'twitch':
        return twitchLogo
      case 'kick':
        return kickLogo
      case 'youtube':
        return youtubeLogo
      default:
        return twitchLogo
    }
  }

  useEffect(() => {
    const allMessages = [
      ...chat.map((data, index) => ({
        ...data,
        id: `twitch-${index}`,
        platform: 'twitch' as const,
        author: {
          name: data.name,
          color: data.color ?? 'blue'
        },
        message: {
          text: data.message
        },
        timestamp: data.timestamp || Date.now()
      })),
      ...kickChat.map((data: any, index: number) => ({
        ...data,
        id: `kick-${index}`,
        platform: 'kick' as const,
        author: {
          name: data.sender?.username || 'Kick User',
          color: data.sender.identity.color ?? '#00ff00'
        },
        message: {
          text: data.content || data.message || ''
        },
        timestamp: data.timestamp || Date.now()
      })),
      ...youtubeChat.map((data: any, index: number) => ({
        id: `youtube-${index}`,
        platform: 'youtube' as const,
        author: {
          name: data.author?.name || 'YouTube User',
          color: data.author?.color ?? '#ff0000'
        },
        message: {
          text: data.message?.text || data.content || ''
        },
        timestamp: data.timestamp || Date.now()
      }))
    ]

    // Ordenar mensagens por timestamp (mais antigas primeiro)
    const sortedMessages = allMessages.sort((a, b) => a.timestamp - b.timestamp)

    setAllChats(sortedMessages)
  }, [chat, kickChat, youtubeChat])

  // Scroll automático para novas mensagens de todas as plataformas
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [allChats, replayAt])

  // Reexibe as mensagens expiradas quando o chat volta do Ctrl+Alt+A
  useEffect(() => {
    const handleReplay = () => {
      setReplayAt(Date.now())
      setNow(Date.now())
    }

    window.electron.ipcRenderer.on('replay-messages', handleReplay)
    return () => {
      window.electron.ipcRenderer.removeListener('replay-messages', handleReplay)
    }
  }, [])

  // Toca o som de alerta quando chegam novas mensagens
  useEffect(() => {
    if (prevCountRef.current === null) {
      prevCountRef.current = allChats.length
      return
    }

    if (allChats.length > prevCountRef.current) {
      const newMessages = allChats.slice(prevCountRef.current)
      const hasUserMessage = newMessages.some(
        (msg) => !['CONEXÃO', 'AJUDA'].includes(msg.author.name)
      )

      if (hasUserMessage) {
        playAlertSound(config?.alertSound)
      }
    }

    prevCountRef.current = allChats.length
  }, [allChats, config?.alertSound])

  // Atualiza o relógio para expirar mensagens antigas
  useEffect(() => {
    if (!messageDuration) return undefined

    const interval = setInterval(() => setNow(Date.now()), 1000)

    return () => clearInterval(interval)
  }, [messageDuration])

  // Filtra mensagens que já expiraram (0 = sempre visível)
  const visibleChats =
    messageDuration > 0
      ? allChats.filter(
          (data) => now - Math.max(data.timestamp, replayAt) < messageDuration * 1000
        )
      : allChats

  return (
    <main
      className={cn(
        'relative w-screen h-screen flex flex-col overflow-hidden rounded-[8px] bg-gray-900/95 backdrop-blur-sm border border-gray-600/80',
        !showWindow && 'bg-transparent backdrop-blur-none border-transparent'
      )}
    >
      <Header eyeClick={() => {}} />

      <div
        className={cn(
          'mt-8 overflow-y-auto overflow-x-hidden flex-1 scroll px-3 pb-3',
          !showWindow && 'scroll-none'
        )}
      >
        <div className="flex flex-col justify-end min-h-full space-y-2">
          {visibleChats
            .sort((a, b) => a.timestamp - b.timestamp)
            .map((data, index) => (
              <div
                className={cn(
                  'flex gap-2 p-0 rounded-md transition-all duration-200 fade-in',
                  index % 2 === 0 && 'bg-gray-800/10',
                  !showWindow && 'bg-transparent'
                )}
                key={data.id}
              >
                {/* Logo da plataforma */}
                <span className="flex-shrink-0 mt-1 inline">
                  <img
                    src={getPlatformLogo(data.platform)}
                    alt={`${data.platform} logo`}
                    className="w-4 h-4 object-contain rounded-sm"
                  />
                </span>

                <div className="items-center min-w-0 inline">
                  <span
                    className="text-outline text-nowrap inline mr-1"
                    style={{
                      color: data.author.color,
                      fontSize: `${config?.font?.size ?? 14}px`,
                      fontWeight: config?.font?.weight ?? 400
                    }}
                  >
                    {data.author.name}:
                  </span>

                  <div
                    className="text-white inline text-outline-two break-words mt-0.5 leading-relaxed"
                    style={{
                      fontSize: `${config?.font?.size ?? 14}px`,
                      fontWeight: config?.font?.weight ?? 400
                    }}
                    dangerouslySetInnerHTML={{
                      __html: processMessageHTML(data.message.text)
                    }}
                  />
                </div>
              </div>
            ))}
        </div>
        {/* Ref to keep scroll at the end */}
        <div ref={messagesEndRef} />
      </div>
    </main>
  )
}
