import { BufferTarget, canEncodeAudio, canEncodeVideo, HlsOutputFormat, MediaStreamAudioTrackSource, MediaStreamVideoTrackSource, MpegTsOutputFormat, NullTarget, Output, PathedTarget } from 'mediabunny'
import { registerAacEncoder } from '@mediabunny/aac-encoder'

export async function broadcast(canvas: HTMLCanvasElement, mic: MediaStreamTrack, key: string, signal: AbortSignal, sent: () => void, fail: (message: string) => void) {
  const bitrate = 2_500_000
  if (!await canEncodeVideo('avc', {width:1280,height:720,bitrate})) throw new Error('H.264 encoding unavailable. Try current Chrome or Safari on another supported device.')
  if (!await canEncodeAudio('aac')) registerAacEncoder()
  signal.throwIfAborted()
  const id = crypto.randomUUID()
  const track = canvas.captureStream(25).getVideoTracks()[0]
  const video = new MediaStreamVideoTrackSource(track, {codec:'avc', bitrate, keyFrameInterval:2, latencyMode:'realtime'})
  const audio = new MediaStreamAudioTrackSource(mic, {codec:'aac', bitrate:128000})
  let queue = Promise.resolve(), pending = 0
  let last = Date.now()
  const check = window.setInterval(()=>{if(Date.now()-last>16000) fail('Upload stalled. Check your connection and restart.')},3000)
  function upload(path:string, buffer:ArrayBuffer) {
    if(signal.aborted) return
    if(++pending>8) return fail('Upload cannot keep up. Try a faster connection.')
    queue = queue.then(async()=>{
      signal.throwIfAborted()
      // YouTube accepts simple POSTs but does not expose the response to browser JavaScript.
      await fetch(`https://a.upload.youtube.com/http_upload_hls?cid=${encodeURIComponent(key)}&copy=0&file=${path}`, {
        method:'POST', mode:'no-cors', credentials:'omit', redirect:'follow', referrerPolicy:'no-referrer', body:buffer, signal
      })
      pending--
      if(path.endsWith('.m3u8') && !signal.aborted){last=Date.now();sent()}
    }).catch(()=>{if(!signal.aborted) fail('Network error sending to YouTube. Check your connection.')})
  }
  const output = new Output({
    format:new HlsOutputFormat({live:true, maxLiveSegmentCount:4, targetDuration:3, segmentFormat:new MpegTsOutputFormat(),getSegmentPath:({n})=>`${id}-${n}.ts`}),
    target:new PathedTarget('master.m3u8',({path,isRoot})=>isRoot?new NullTarget():new BufferTarget({onFinalize:buffer=>upload(path,buffer)}))
  })
  signal.addEventListener('abort',()=>{
    clearInterval(check);track.stop();void output.cancel().catch(()=>{})
  },{once:true})
  output.addVideoTrack(video,{frameRate:25});output.addAudioTrack(audio)
  for(const source of [video,audio]) source.errorPromise.catch(()=>{if(!signal.aborted)fail('Encoding stopped. Check camera and microphone access.')})
  await output.start()
}
