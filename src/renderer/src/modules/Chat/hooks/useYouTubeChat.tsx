import { useConfigStore } from '../../../shared/store/useConfigStore'
import { useEffect, useState } from 'react'
import YouTubeScraperService from '../../../shared/api/youtubeScraper'

interface ChatMessage {
  id: string
  author: {
    name: string
    color: string
  }
  message: {
    text: string
  }
  timestamp: number
}

// const bots = ['StreamElements', 'Usuário']

export default function useYouTubeChat() {
  const [youtubeChat, setYoutubeChat] = useState<ChatMessage[]>([])
  console.log('youtubeChat', youtubeChat)
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const { config } = useConfigStore()

  // Configuração do intervalo de polling (em ms)
  const POLLING_INTERVAL = 1500 // 1.5 segundos para melhor responsividade
  const RETRY_INTERVAL = 30000 // nova tentativa de conexão

  // Função para processar emojis do YouTube
  const processYouTubeEmojis = (message: string): string => {
    // Regex para encontrar emojis no formato [emoji:ID:nome] ou outros formatos do YouTube
    const emojiRegex = /\[emoji:(\d+):([^\]]+)\]/g

    return message.replace(emojiRegex, (_, emojiId, emojiName) => {
      const emojiUrl = `https://yt3.ggpht.com/${emojiId}`
      return `<img style="display:inline; width:24px; height:24px; vertical-align:middle; margin:0 2px;" src="${emojiUrl}" alt="${emojiName}" title="${emojiName}" />`
    })
  }

  const addStatusMessage = (text: string) => {
    setYoutubeChat((prev) => [
      ...prev,
      {
        id: `Conexão-YouTube-${Date.now()}`,
        author: {
          name: 'YouTube-connect',
          color: '#ff0000'
        },
        message: { text },
        timestamp: Date.now()
      }
    ])
  }

  // Depende do objeto youtube (e não só do nome): cada "Salvar" cria um objeto novo,
  // então salvar o mesmo canal também reconecta
  useEffect(() => {
    const channelName = config?.youtube?.channelName
    setError(null)
    setIsConnected(false)
    setIsLoading(false)

    if (!channelName) return

    // Invalida tentativas e polling desta execução quando o canal muda
    let cancelled = false
    let retryTimeout: ReturnType<typeof setTimeout> | undefined
    let pollingInterval: ReturnType<typeof setInterval> | undefined
    let warnedFailure = false

    const startPolling = (scraper: YouTubeScraperService, chatId: string) => {
      const pollMessages = async () => {
        try {
          const messages = await scraper.getLiveChatMessages(chatId)
          if (cancelled || messages.length === 0) return

          setYoutubeChat((prevChat) => {
            // Filtrar mensagens duplicadas usando o estado atual
            const newMessages = messages.filter(
              (data) =>
                !prevChat.some(
                  (msg) =>
                    msg.author.name === data.author.name && msg.message.text === data.message.text
                )
            )

            return newMessages.length > 0 ? [...prevChat, ...newMessages] : prevChat
          })
        } catch (error) {
          console.error('Erro ao obter mensagens via scraping:', error)
          setError('Erro ao obter mensagens do chat')
        }
      }

      pollingInterval = setInterval(pollMessages, POLLING_INTERVAL)

      // Buscar mensagens iniciais imediatamente
      pollMessages()
    }

    const connect = async () => {
      try {
        setIsLoading(true)

        const scraper = new YouTubeScraperService()

        const channel = await scraper.searchChannel(channelName)
        if (cancelled) return
        if (!channel) throw new Error(`Canal "${channelName}" não encontrado.`)

        const liveInfo = await scraper.getLiveChatInfo(channel.id)
        if (cancelled) return
        if (!liveInfo) throw new Error('Canal não está transmitindo ao vivo no momento.')

        setError(null)
        setIsLoading(false)
        setIsConnected(true)
        addStatusMessage(`Conectado ao "${channelName}"`)
        startPolling(scraper, liveInfo.chatId)
      } catch (error) {
        if (cancelled) return

        console.error('Erro ao conectar ao YouTube:', error)
        setError(error instanceof Error ? error.message : 'Erro ao conectar ao YouTube')
        setIsLoading(false)

        // Avisa só na primeira falha para não encher o chat a cada tentativa
        if (!warnedFailure) {
          warnedFailure = true
          addStatusMessage(
            `Não foi possível conectar ao "${channelName}". Tentando novamente a cada ${RETRY_INTERVAL / 1000}s...`
          )
        }

        retryTimeout = setTimeout(connect, RETRY_INTERVAL)
      }
    }

    addStatusMessage(`Conectando ao canal "${channelName}" ...`)
    connect()

    return () => {
      cancelled = true
      clearTimeout(retryTimeout)
      clearInterval(pollingInterval)
    }
  }, [config?.youtube])

  return {
    youtubeChat,
    isConnected,
    error,
    isLoading,
    processYouTubeEmojis
  }
}
