// OSOKA audio bridge. Only eRender / shared-mode loopback is opened.
// Raw samples never leave the process. The parent receives RMS and master volume.
using System;
using System.Threading;
using System.Runtime.InteropServices;
using System.Globalization;

class Loopback {
    [ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Devices {}
    [ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface Enumerator {
        void EnumAudioEndpoints(int flow,int mask,out IntPtr devices);
        void GetDefaultAudioEndpoint(int flow,int role,out Device device);
    }
    [ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface Device {
        void Activate(ref Guid iid,int context,IntPtr activation,[MarshalAs(UnmanagedType.IUnknown)]out object result);
        void OpenPropertyStore(int flags,out IntPtr p);
        void GetId([MarshalAs(UnmanagedType.LPWStr)]out string id);
    }
    [ComImport,Guid("5CDF2C82-841E-4546-9722-0CF74078229A"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface Volume {
        void RegisterControlChangeNotify(IntPtr ptr);
        void UnregisterControlChangeNotify(IntPtr ptr);
        void GetChannelCount(out uint count);
        void SetMasterVolumeLevel(float db,IntPtr context);
        void SetMasterVolumeLevelScalar(float value,IntPtr context);
        void GetMasterVolumeLevel(out float db);
        void GetMasterVolumeLevelScalar(out float value);
    }
    [ComImport,Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface AudioClient {
        void Initialize(int mode,uint flags,long buffer,long period,IntPtr format,IntPtr session);
        void GetBufferSize(out uint frames);
        void GetStreamLatency(out long latency);
        void GetCurrentPadding(out uint frames);
        void IsFormatSupported(int mode,IntPtr fmt,out IntPtr other);
        void GetMixFormat(out IntPtr format);
        void GetDevicePeriod(out long normal,out long min);
        void Start();
        void Stop();
        void Reset();
        void SetEventHandle(IntPtr ev);
        void GetService(ref Guid iid,[MarshalAs(UnmanagedType.IUnknown)]out object service);
    }
    [ComImport,Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface Capture {
        void GetBuffer(out IntPtr data,out uint frames,out uint flags,IntPtr deviceTime,IntPtr clock);
        void ReleaseBuffer(uint count);
        void GetNextPacketSize(out uint frames);
    }
    static T Open<T>(Device device) {
        var id=typeof(T).GUID;object result;
        device.Activate(ref id,23,IntPtr.Zero,out result);return (T)result;
    }
    static void Release(object o) {if(o!=null)Marshal.ReleaseComObject(o);}
    static volatile bool enabled,done;
    static int target=-1;
    static void Commands() {
        try {
            string s;
            while((s=Console.ReadLine())!=null) {
                if(s=="on"||s=="off")enabled=s=="on";
                else {int v;if(int.TryParse(s,out v)&&v>=0&&v<=100)Interlocked.Exchange(ref target,v);}
            }
        } finally {done=true;}
    }
    // Cascaded low-pass stages isolate bass. Fast rises above a moving baseline accent beats.
    // Hann-windowed, real-input FFT. The helper emits only magnitudes, never PCM.
    const int N=4096;
    static readonly double[] history=new double[N], re=new double[N], im=new double[N], window=new double[N], bins=new double[16];
    static readonly double[] limits={55,80,115,165,235,335,475,675,960,1365,1940,2760,3920,5570,7920,20000};
    static int head, rate;
    static void Reset(int sampleRate){
        rate=sampleRate;head=0;Array.Clear(history,0,N);
        for(int i=0;i<N;i++)window[i]=.5-.5*Math.Cos(2*Math.PI*i/N);
    }
    static string Spectrum(){
        for(int i=0,j=0;i<N;i++){
            re[j]=history[(head+i)&(N-1)]*window[i];im[j]=0;
            int bit=N>>1;while(bit>0&&(j&bit)!=0){j^=bit;bit>>=1;} j^=bit;
        }
        for(int len=2;len<=N;len<<=1){
            double a=-2*Math.PI/len,cs=Math.Cos(a),sn=Math.Sin(a);
            for(int start=0;start<N;start+=len){
                double x=1,y=0;
                for(int i=start;i<start+len/2;i++){
                    int j=i+len/2;
                    double r=re[j]*x-im[j]*y,s=im[j]*x+re[j]*y;
                    re[j]=re[i]-r;im[j]=im[i]-s;re[i]+=r;im[i]+=s;
                    double next=x*cs-y*sn;y=x*sn+y*cs;x=next;
                }
            }
        }
        Array.Clear(bins,0,16);
        for(int i=1,k=0;i<N/2;i++){
            double hz=(double)i*rate/N;
            if(hz<26)continue;
            while(k<16&&hz>=limits[k])k++;
            if(k==16)break;
            bins[k]+=re[i]*re[i]+im[i]*im[i];
        }
        var text=new System.Text.StringBuilder();
        foreach(double b in bins)text.AppendFormat(" {0:F6}",Math.Sqrt(16.0*b/3)/N);
        return text.ToString();
    }
    static unsafe double Read(Capture capture,int channels,int bits,bool fp) {
        uint n;long count=0;double sum=0,mix=0;
        for(int pass=0;pass<64;pass++){
            capture.GetNextPacketSize(out n);if(n==0)break;
            uint flags;IntPtr data;
            capture.GetBuffer(out data,out n,out flags,IntPtr.Zero,IntPtr.Zero);
            try {
                int samples=checked((int)n*channels);
                count+=samples;
                if((flags&2)!=0||data==IntPtr.Zero){for(int j=0;j<n;j++)history[head++&(N-1)]=0;head&=N-1;continue;}
                for(int i=0;i<samples;i++){
                    double x=fp?((float*)data)[i]:bits==16?((short*)data)[i]/32768.0:((int*)data)[i]/2147483648.0;
                    sum+=x*x;
                    mix+=x;
                    if(i%channels==channels-1){
                        history[head]=mix/channels;mix=0;head=(head+1)&(N-1);
                    }
                }
            }finally{capture.ReleaseBuffer(n);}
        }
        double rms=count==0?0:Math.Sqrt(sum/count);
        if(count==0)Array.Clear(history,0,N);
        return rms;
    }
    static void Run(bool probe) {
        var e=(Enumerator)new Devices();Device device=null;Volume volume=null;
        AudioClient audio=null;Capture capture=null;
        try {
            e.GetDefaultAudioEndpoint(0,1,out device);
            string id;device.GetId(out id);
            volume=Open<Volume>(device);
            int bits=0,channels=0,step=0;bool fp=false;
            int last=-2;double max=0;
            while(!done) {
                if(enabled&&audio==null){
                    audio=Open<AudioClient>(device);
                    IntPtr fmt;audio.GetMixFormat(out fmt);
                    try {
                        int type=(ushort)Marshal.ReadInt16(fmt);
                        Reset(Marshal.ReadInt32(fmt,4));
                        channels=Marshal.ReadInt16(fmt,2);bits=Marshal.ReadInt16(fmt,14);
                        if(type==65534)type=Marshal.ReadInt16(fmt,24);
                        fp=type==3;
                        if(!(fp&&bits==32 || type==1&&(bits==16||bits==32)) || channels<=0 ||
                            Marshal.ReadInt16(fmt,12)!=channels*bits/8)throw new NotSupportedException();
                        audio.Initialize(0,0x20000,1500000,0,fmt,IntPtr.Zero);
                    }finally{Marshal.FreeCoTaskMem(fmt);}
                    var cls=typeof(Capture).GUID;object service;
                    audio.GetService(ref cls,out service);capture=(Capture)service;audio.Start();
                } else if(!enabled&&audio!=null) {
                    audio.Stop();Release(capture);Release(audio);capture=null;audio=null;
                }
                int next=Interlocked.Exchange(ref target,-1);
                if(next>=0)volume.SetMasterVolumeLevelScalar(next/100f,IntPtr.Zero);
                float scalar;volume.GetMasterVolumeLevelScalar(out scalar);
                int v=(int)Math.Round(scalar*100);
                double rms=capture==null?0:Read(capture,channels,bits,fp);
                max=Math.Max(max,rms);
                if(!probe&&(v!=last||capture!=null))Console.WriteLine("{0} {1:F5}{2}",v,rms,capture==null?"":Spectrum());
                last=v;
                if(probe&&step>=35){Console.WriteLine("Loopback ready, signal detected: "+(max>0));return;}
                if(++step%(enabled?90:12)==0){
                    Device d;e.GetDefaultAudioEndpoint(0,1,out d);
                    string current;try{d.GetId(out current);}finally{Release(d);}
                    if(current!=id)return;
                }
                Thread.Sleep(enabled?32:200);
            }
        }finally{Release(capture);Release(audio);Release(volume);Release(device);Release(e);}
    }
    [MTAThread]static int Main(string[] args){
        if(args.Length==1&&args[0]=="--check-bands"){
            double lower=26;
            for(int b=0;b<16;b++){
                Reset(48000);double f=(lower+limits[b])/2;lower=limits[b];
                for(int i=0;i<N;i++)history[i]=.03*Math.Sin(i*2*Math.PI*f/rate);
                Spectrum();for(int j=0;j<16;j++)if(j!=b&&bins[j]>=bins[b])return 2;
            }
            Console.WriteLine("16 frequency bands verified");return 0;
        }
        Thread.CurrentThread.CurrentCulture=CultureInfo.InvariantCulture;
        bool probe=args.Length==1&&args[0]=="--test";
        if(probe)enabled=true;else new Thread(Commands){IsBackground=true}.Start();
        while(!done) {
            try{Run(probe);if(probe)return 0;}
            catch(Exception ex){
                Console.Error.WriteLine("Audio endpoint unavailable: "+ex.GetType().Name+" "+ex.HResult);
                if(probe)return 1;
                Console.WriteLine("-1 0");Thread.Sleep(2500);
            }
        }
        return 0;
    }
}
