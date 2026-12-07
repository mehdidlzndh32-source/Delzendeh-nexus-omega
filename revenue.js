(() => {
  const form=document.getElementById('leadForm');
  const toast=document.getElementById('toast');
  let timer;
  function notify(message){toast.textContent=message;toast.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>toast.classList.remove('show'),3500)}
  document.querySelectorAll('[data-service]').forEach(link=>link.addEventListener('click',()=>{document.getElementById('service').value=link.dataset.service;setTimeout(()=>document.getElementById('request').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}),0)}));
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const data=new FormData(form);
    if(!data.get('consent')){notify('برای ادامه، رضایت به استفاده از اطلاعات درخواست لازم است.');return;}
    const subject=`درخواست همکاری Delzendeh | ${String(data.get('service')).slice(0,100)}`;
    const body=[`نام/سازمان: ${data.get('name')}`,`ایمیل: ${data.get('email')}`,`منطقه: ${data.get('region')||'ثبت نشده'}`,`خدمت: ${data.get('service')}`,`شرح: ${data.get('message')}`,'','این پیام توسط متقاضی از صفحه درخواست Delzendeh تهیه شده است.'].join('\n');
    const configuredEmail=window.DELZENDEH_SALES_EMAIL;
    if(typeof configuredEmail==='string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail)){
      window.location.href=`mailto:${encodeURIComponent(configuredEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      notify('پیش‌نویس ایمیل باز می‌شود؛ برای ارسال، آن را در برنامه ایمیل خود تأیید کنید.');
    }else{
      const blob=new Blob(['\ufeff'+body],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const anchor=document.createElement('a');anchor.href=url;anchor.download='delzendeh-inquiry-draft.txt';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      notify('فایل پیش‌نویس روی دستگاه شما دانلود شد؛ هنوز برای Delzendeh ارسال نشده است.');
    }
  });
})();
