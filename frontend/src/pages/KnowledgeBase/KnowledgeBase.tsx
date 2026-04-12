/**
 * 知识库管理页面（仅管理员）
 * 支持查看、添加、删除 RAG 知识库中的文档块
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Card,
  Button,
  Table,
  Form,
  Input,
  AutoComplete,
  message,
  Space,
  Typography,
  Popconfirm,
  Tag,
} from 'antd';
import { DatabaseOutlined, PlusOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons';
import { ApiService } from '../../services/api.service';
import { BRAND_LOGO_URL } from '../../config/brand';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface DocItem {
  id: string;
  content: string;
  source: string;
}

const KnowledgeBase: React.FC = () => {
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [form] = Form.useForm();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  /** 表格中已出现的来源 + 默认 manual，便于添加时下拉选择 */
  const existingSources = useMemo(() => {
    const s = new Set<string>();
    s.add('manual');
    docs.forEach((d) => {
      const v = (d.source || '').trim();
      if (v) s.add(v);
    });
    return [...s].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
  }, [docs]);

  const fetchDocs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await ApiService.get<{ success: boolean; data?: DocItem[]; warning?: string }>('/knowledge/list');
      if (res?.success && Array.isArray(res.data)) {
        setDocs(res.data);
        if (res.warning && res.data.length === 0) {
          message.info('知识库为空或未初始化，请先运行 build_knowledge.py 或通过下方表单添加文档');
        }
      } else {
        setDocs([]);
      }
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : '加载知识库失败';
      message.error(msg);
      setDocs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  const handleAdd = async () => {
    try {
      const values = await form.validateFields();
      setAddLoading(true);
      const res = await ApiService.post<{ success: boolean; chunks_added?: number; error?: string }>(
        '/knowledge/add',
        { content: values.content, source: values.source || 'manual' }
      );
      if (res?.success) {
        const n = res.chunks_added;
        message.success(typeof n === 'number' ? `已添加 ${n} 个文本块` : '添加成功');
        form.resetFields();
        fetchDocs();
      } else {
        message.error(res?.error || '添加失败');
      }
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(e?.response?.data?.detail || '添加失败');
    } finally {
      setAddLoading(false);
    }
  };

  const handleDelete = async (ids: string[]) => {
    if (!ids.length) {
      message.warning('请选择要删除的文档');
      return;
    }
    try {
      const res = await ApiService.post<{ success: boolean; deleted?: number; error?: string }>(
        '/knowledge/delete',
        { ids }
      );
      if (res?.success) {
        const n = res.deleted;
        message.success(typeof n === 'number' ? `已删除 ${n} 个文本块` : '删除成功');
        setSelectedRowKeys([]);
        fetchDocs();
      } else {
        message.error(res?.error || '删除失败');
      }
    } catch (e: any) {
      message.error(e?.response?.data?.detail || '删除失败');
    }
  };

  const columns = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 120,
      ellipsis: true,
      render: (id: string) => <Text type="secondary" style={{ fontSize: 12 }} copyable>{id.slice(0, 12)}...</Text>,
    },
    {
      title: '来源',
      dataIndex: 'source',
      key: 'source',
      width: 140,
      render: (s: string) => <Tag color="blue">{s || '-'}</Tag>,
    },
    {
      title: '内容预览',
      dataIndex: 'content',
      key: 'content',
      ellipsis: true,
      render: (c: string) => (
        <Text ellipsis style={{ maxWidth: 400 }}>{c}</Text>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px', maxWidth: 1200, margin: '0 auto' }}>
      <Card
        style={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          marginBottom: 24,
        }}
      >
        <Space align="center">
          <img src={BRAND_LOGO_URL} alt="" width={36} height={36} aria-hidden style={{ display: 'block' }} />
          <DatabaseOutlined style={{ fontSize: 28 }} />
          <div>
            <Title level={3} style={{ color: 'white', margin: 0 }}>知识库管理</Title>
            <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14 }}>
              管理 RAG 智能问答的日照旅游知识库，支持查看、添加、删除文档块
            </Text>
          </div>
        </Space>
      </Card>

      <Card title="添加文档" style={{ marginBottom: 24 }}>
        <Form form={form} layout="vertical" onFinish={handleAdd}>
          <Form.Item
            name="content"
            label="文档内容"
            rules={[{ required: true, message: '请输入文档内容' }]}
          >
            <TextArea
              rows={6}
              placeholder="输入要添加到知识库的文本，例如景点介绍、门票信息等。系统会自动切分为多个文本块。"
            />
          </Form.Item>
          <Form.Item name="source" label="来源标识" initialValue="manual">
            <AutoComplete
              options={existingSources.map((s) => ({ value: s, label: s }))}
              placeholder="从下拉选已有来源，或直接输入新标识"
              allowClear
              style={{ width: '100%', maxWidth: 480 }}
              filterOption={(input, option) =>
                String(option?.value ?? '')
                  .toLowerCase()
                  .includes((input || '').trim().toLowerCase())
              }
            />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={addLoading} icon={<PlusOutlined />}>
              添加
            </Button>
          </Form.Item>
        </Form>
      </Card>

      <Card
        title={
          <Space>
            <span>知识库文档列表</span>
            <Button type="link" size="small" icon={<ReloadOutlined />} onClick={fetchDocs} loading={loading}>
              刷新
            </Button>
          </Space>
        }
        extra={
          selectedRowKeys.length > 0 && (
            <Popconfirm
              title={`确定删除选中的 ${selectedRowKeys.length} 个文档块？`}
              onConfirm={() => handleDelete(selectedRowKeys as string[])}
            >
              <Button danger icon={<DeleteOutlined />}>删除选中</Button>
            </Popconfirm>
          )
        }
      >
        <Table
          rowKey="id"
          columns={columns}
          dataSource={docs}
          loading={loading}
          pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (t) => `共 ${t} 条` }}
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
          }}
          scroll={{ x: 600 }}
        />
      </Card>
    </div>
  );
};

export default KnowledgeBase;
