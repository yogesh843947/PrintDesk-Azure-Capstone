variable "subscription_id" {
  description = "Azure subscription ID"
  type        = string
}

variable "resource_group_name" {
  description = "Trainer-assigned resource group"
  type        = string
}

variable "project_name" {
  type    = string
  default = "printdesk"
}

variable "vm_size" {
  type = string
}

variable "admin_username" {
  type    = string
  default = "azureuser"
}

variable "allowed_ssh_cidr" {
  type = string
}

variable "ssh_public_key_path" {
  type = string
}

variable "runtime_identity_id" {
  type = string
}

variable "tags" {
  type    = map(string)
  default = {}
}
