<!-- @component
Контакты: развёрнутый лист самолётика — слева имя и контакты, справа текст страницы и форма заявки.
-->
<script lang="ts">
  import ContactList from '$components/ContactList';
  import Layout from '$components/Layout';
  import Content from '$core/Content';
  import Form from '$core/Form';

  let { page } = $props();
</script>

<Layout {page}>
  <article class="sheet" data-shot="portrait" data-layout="contacts">
    <div class="contacts">
      <ContactList title={page.title} />
      <div class="write">
        <div class="lead"><Content of={page} /></div>
        <Form name="inquiry" />
      </div>
    </div>
  </article>
</Layout>
